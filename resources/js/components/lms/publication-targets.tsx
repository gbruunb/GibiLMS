import { router } from '@inertiajs/react';
import { Undo2 } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import type { PublishStatus } from '@/types';

export type Publication = {
    id: number;
    status: PublishStatus;
    publishAt: string | null;
    dueAt: string | null;
    closesAt: string | null;
};
export type SectionTarget = {
    id: number;
    name: string;
    publication: Publication | null;
};
export type Target = {
    section_id: number;
    enabled: boolean;
    publish_at: string;
    due_at: string;
    closes_at: string;
    draft: boolean;
};

/** datetime-local works in local time; the server stores UTC. */
export const toLocal = (iso: string | null) =>
    iso
        ? new Date(
              new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000,
          )
              .toISOString()
              .slice(0, 16)
        : '';
export const toIso = (local: string) =>
    local ? new Date(local).toISOString() : null;

export function initialTargets(
    sections: SectionTarget[],
    isNew: boolean,
): Target[] {
    return sections.map((s) => ({
        section_id: s.id,
        enabled: s.publication !== null || isNew,
        publish_at: toLocal(s.publication?.publishAt ?? null),
        due_at: toLocal(s.publication?.dueAt ?? null),
        closes_at: toLocal(s.publication?.closesAt ?? null),
        draft: s.publication?.status === 'draft',
    }));
}

export function serializeTargets(targets: Target[]) {
    return targets
        .filter((tg) => tg.enabled)
        .map((tg) => ({
            section_id: tg.section_id,
            publish_at: toIso(tg.publish_at),
            due_at: toIso(tg.due_at),
            closes_at: toIso(tg.closes_at),
            draft: tg.draft,
        }));
}

/** Which sections get the work, each with its own dates (CNT-2, CNT-4). */
export function PublicationTargets({
    sections,
    value,
    onChange,
    errors,
}: {
    sections: SectionTarget[];
    value: Target[];
    onChange: (targets: Target[]) => void;
    errors: Record<string, string | undefined>;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const set = (index: number, patch: Partial<Target>) =>
        onChange(
            value.map((tg, i) => (i === index ? { ...tg, ...patch } : tg)),
        );

    return (
        <section aria-labelledby="publish-title" className="space-y-4">
            <div>
                <h2 id="publish-title" className="text-lg font-semibold">
                    {t('Sections and dates')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t(
                        'Leave "Publish at" empty to publish when you save. A future time schedules it.',
                    )}
                </p>
            </div>
            <ul className="divide-y rounded-lg border bg-card">
                {sections.map((s, index) => {
                    const target = value[index];

                    return (
                        <li key={s.id} className="space-y-3 p-4">
                            <label className="flex items-center gap-3 font-medium">
                                <Checkbox
                                    checked={target.enabled}
                                    disabled={s.publication !== null}
                                    onCheckedChange={(v) =>
                                        set(index, { enabled: v === true })
                                    }
                                />
                                {s.name}
                                {s.publication?.status === 'published' && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="ml-auto"
                                        onClick={() =>
                                            router.post(
                                                path(
                                                    `publications/${s.publication?.id}/draft`,
                                                ),
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        <Undo2 aria-hidden="true" />
                                        {t('Back to draft')}
                                    </Button>
                                )}
                            </label>
                            {target.enabled && (
                                <div className="grid gap-3 sm:grid-cols-4">
                                    {(
                                        [
                                            'publish_at',
                                            'due_at',
                                            'closes_at',
                                        ] as const
                                    ).map((field) => (
                                        <div
                                            key={field}
                                            className="grid gap-1.5"
                                        >
                                            <Label
                                                htmlFor={`${field}-${s.id}`}
                                                className="text-sm font-normal text-muted-foreground"
                                            >
                                                {
                                                    {
                                                        publish_at:
                                                            t('Publish at'),
                                                        due_at: t('Due'),
                                                        closes_at: t(
                                                            'Closes (no more submissions)',
                                                        ),
                                                    }[field]
                                                }
                                            </Label>
                                            <Input
                                                id={`${field}-${s.id}`}
                                                type="datetime-local"
                                                value={target[field]}
                                                onChange={(e) =>
                                                    set(index, {
                                                        [field]: e.target.value,
                                                    })
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors[
                                                        `targets.${index}.${field}`
                                                    ]
                                                }
                                            />
                                        </div>
                                    ))}
                                    <label className="flex items-end gap-2 pb-2 text-sm">
                                        <Checkbox
                                            checked={target.draft}
                                            onCheckedChange={(v) =>
                                                set(index, {
                                                    draft: v === true,
                                                })
                                            }
                                        />
                                        {t('Keep as draft')}
                                    </label>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
