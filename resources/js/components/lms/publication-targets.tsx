import { router } from '@inertiajs/react';
import { Check, Copy, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';
import type { PublishStatus } from '@/types';

export type Publication = {
    id: number;
    status: PublishStatus;
    publishAt: string | null;
    dueAt: string | null;
    closesAt: string | null;
    hasSubmissions?: boolean;
};
export type SectionTarget = {
    id: number;
    name: string;
    publication: Publication | null;
};

type PublishMode = 'now' | 'schedule' | 'draft';
type CloseMode = 'none' | 'at_due' | 'custom';

export type Target = {
    section_id: number;
    enabled: boolean;
    publish_mode: PublishMode;
    publish_at: string;
    due_at: string;
    close_mode: CloseMode;
    closes_at: string;
    /** Already out: its publish choice is fixed (see "Back to draft"). */
    published: boolean;
};

/** The dates of one section, without which section it is. */
type Settings = Omit<Target, 'section_id' | 'enabled' | 'published'>;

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

const settingsOf = (tg: Target): Settings => ({
    publish_mode: tg.publish_mode,
    publish_at: tg.publish_at,
    due_at: tg.due_at,
    close_mode: tg.close_mode,
    closes_at: tg.closes_at,
});

const sameSettings = (a: Target, b: Target) =>
    JSON.stringify(settingsOf(a)) === JSON.stringify(settingsOf(b));

export function initialTargets(
    sections: SectionTarget[],
    isNew: boolean,
): Target[] {
    return sections.map((s) => {
        const p = s.publication;
        const due = toLocal(p?.dueAt ?? null);
        const closes = toLocal(p?.closesAt ?? null);

        return {
            section_id: s.id,
            enabled: p !== null || isNew,
            publish_mode:
                p?.status === 'draft'
                    ? 'draft'
                    : p?.status === 'scheduled'
                      ? 'schedule'
                      : 'now',
            publish_at: toLocal(p?.publishAt ?? null),
            due_at: due,
            close_mode: !closes ? 'none' : closes === due ? 'at_due' : 'custom',
            closes_at: closes,
            published: p?.status === 'published',
        };
    });
}

export function serializeTargets(targets: Target[]) {
    return targets
        .filter((tg) => tg.enabled)
        .map((tg) => ({
            section_id: tg.section_id,
            publish_at:
                !tg.published && tg.publish_mode === 'schedule'
                    ? toIso(tg.publish_at)
                    : null,
            due_at: toIso(tg.due_at),
            closes_at:
                tg.close_mode === 'at_due'
                    ? toIso(tg.due_at)
                    : tg.close_mode === 'custom'
                      ? toIso(tg.closes_at)
                      : null,
            draft: !tg.published && tg.publish_mode === 'draft',
        }));
}

/**
 * Which sections get the work and their dates (CNT-2, CNT-4). Most courses
 * use the same dates everywhere, so that is one set of fields by default;
 * turning it off gives each section its own, with "Copy to all sections".
 */
export function PublicationTargets({
    sections,
    value,
    onChange,
    errors,
    onReverted,
}: {
    sections: SectionTarget[];
    value: Target[];
    onChange: (targets: Target[]) => void;
    errors: Record<string, string | undefined>;
    /** "Back to draft" saves at once; the page resets its form with this. */
    onReverted?: (sections: SectionTarget[]) => void;
}) {
    const t = useT();
    const enabled = value.filter((tg) => tg.enabled);
    const [same, setSame] = useState(
        enabled.length <= 1 ||
            enabled.every((tg) => sameSettings(tg, enabled[0])),
    );

    // Server errors are keyed by position among the sections sent.
    const errorFor = (sectionId: number, field: string) => {
        const position = enabled.findIndex((tg) => tg.section_id === sectionId);

        return position < 0
            ? undefined
            : errors[`targets.${position}.${field}`];
    };
    const firstError = (field: string) =>
        enabled.map((tg) => errorFor(tg.section_id, field)).find(Boolean);

    const toggleSection = (sectionId: number, on: boolean) => {
        const source = enabled[0];

        onChange(
            value.map((tg) =>
                tg.section_id !== sectionId
                    ? tg
                    : // A section joining "same dates" takes the shared dates.
                      {
                          ...tg,
                          enabled: on,
                          ...(on && same && source ? settingsOf(source) : {}),
                      },
            ),
        );
    };

    const setAll = (patch: Partial<Settings>) =>
        onChange(value.map((tg) => (tg.enabled ? { ...tg, ...patch } : tg)));

    const setOne = (sectionId: number, patch: Partial<Settings>) =>
        onChange(
            value.map((tg) =>
                tg.section_id === sectionId ? { ...tg, ...patch } : tg,
            ),
        );

    const copyToAll = (from: Target) => {
        onChange(
            value.map((tg) =>
                tg.enabled ? { ...tg, ...settingsOf(from) } : tg,
            ),
        );
        notify.success(t('Dates copied to every selected section.'));
    };

    const switchMode = (next: boolean) => {
        // Back to one set of dates: every section takes the first one's.
        if (next && enabled[0]) {
            setAll(settingsOf(enabled[0]));
        }

        setSame(next);
    };

    return (
        <section
            aria-labelledby="publish-title"
            className="max-w-3xl space-y-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 id="publish-title" className="text-lg font-semibold">
                        {t('Sections and dates')}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {t('Choose the sections, then when they see it.')}
                    </p>
                </div>
                {sections.length > 1 && (
                    <label className="flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium">
                        <Switch checked={same} onCheckedChange={switchMode} />
                        {t('Same dates for every section')}
                    </label>
                )}
            </div>

            <SectionPicker
                sections={sections}
                value={value}
                onToggle={toggleSection}
            />

            {enabled.length === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    {t('Pick at least one section.')}
                </p>
            ) : same ? (
                <div className="grid gap-4 rounded-lg border bg-surface p-4">
                    {sections.some((s) => s.publication !== null) && (
                        // Where each section stands now, and the way back to draft.
                        <ul className="flex flex-wrap gap-x-4 gap-y-2 border-b pb-3 text-sm">
                            {sections
                                .filter((s) => s.publication !== null)
                                .map((s) => (
                                    <li
                                        key={s.id}
                                        className="flex items-center gap-1.5"
                                    >
                                        <span className="font-medium">
                                            {s.name}
                                        </span>
                                        <StatusBadge
                                            publication={s.publication}
                                        />
                                        <BackToDraft
                                            publication={s.publication}
                                            onReverted={onReverted}
                                        />
                                    </li>
                                ))}
                        </ul>
                    )}
                    <SettingsFields
                        idPrefix="all"
                        settings={settingsOf(
                            enabled.find((tg) => !tg.published) ?? enabled[0],
                        )}
                        onChange={setAll}
                        error={firstError}
                        hidePublish={enabled.every((tg) => tg.published)}
                        publishNote={
                            enabled.some((tg) => tg.published)
                                ? t(
                                      'Published sections keep their status. These choices apply to the others.',
                                  )
                                : undefined
                        }
                    />
                </div>
            ) : (
                <ul className="grid gap-3">
                    {sections.map((s) => {
                        const tg = value.find((v) => v.section_id === s.id);

                        if (!tg?.enabled) {
                            return null;
                        }

                        return (
                            <li key={s.id} className="rounded-lg border p-4">
                                <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                                    {/* Name, status and what can be done about it, on one line. */}
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-semibold">
                                            {s.name}
                                        </p>
                                        <StatusBadge
                                            publication={s.publication}
                                        />
                                        <BackToDraft
                                            publication={s.publication}
                                            onReverted={onReverted}
                                        />
                                    </div>
                                    {enabled.length > 1 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="ml-auto"
                                            onClick={() => copyToAll(tg)}
                                        >
                                            <Copy aria-hidden="true" />
                                            {t('Copy to all sections')}
                                        </Button>
                                    )}
                                </div>
                                <SettingsFields
                                    idPrefix={`section-${s.id}`}
                                    settings={settingsOf(tg)}
                                    onChange={(patch) => setOne(s.id, patch)}
                                    error={(field) => errorFor(s.id, field)}
                                    hidePublish={tg.published}
                                />
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

/** Sections as pills; a section that already has the work stays on. */
function SectionPicker({
    sections,
    value,
    onToggle,
}: {
    sections: SectionTarget[];
    value: Target[];
    onToggle: (sectionId: number, on: boolean) => void;
}) {
    const t = useT();

    return (
        <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">
                {t('Sections')}
            </legend>
            <div className="flex flex-wrap gap-2">
                {sections.map((s) => {
                    const on =
                        value.find((v) => v.section_id === s.id)?.enabled ??
                        false;
                    // Already has the work: shown, not a button (use "Back to draft").
                    if (s.publication !== null) {
                        return (
                            <span
                                key={s.id}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary-soft px-3 text-sm font-medium text-primary-soft-foreground"
                            >
                                <Check aria-hidden="true" className="size-4" />
                                {s.name}
                            </span>
                        );
                    }

                    return (
                        <button
                            key={s.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => onToggle(s.id, !on)}
                            className={cn(
                                'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors',
                                on
                                    ? 'border-primary bg-primary-soft text-primary-soft-foreground'
                                    : 'text-muted-foreground hover:border-muted-foreground hover:text-foreground',
                            )}
                        >
                            {on && (
                                <Check aria-hidden="true" className="size-4" />
                            )}
                            {s.name}
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}

/** When it appears, when it is due, and when it stops taking submissions. */
function SettingsFields({
    idPrefix,
    settings,
    onChange,
    error,
    hidePublish = false,
    publishNote,
}: {
    idPrefix: string;
    settings: Settings;
    onChange: (patch: Partial<Settings>) => void;
    error: (field: string) => string | undefined;
    /** Already published: nothing to choose (status is shown above). */
    hidePublish?: boolean;
    publishNote?: string;
}) {
    const t = useT();
    const hasDue = settings.due_at !== '';

    return (
        <div className="grid gap-5">
            {!hidePublish && (
                <Row label={t('Publish')} htmlFor={`${idPrefix}-publish`}>
                    <ToggleGroup
                        type="single"
                        size="sm"
                        variant="outline"
                        value={settings.publish_mode}
                        onValueChange={(v) =>
                            v && onChange({ publish_mode: v as PublishMode })
                        }
                        aria-label={t('Publish')}
                    >
                        <ToggleGroupItem value="now">
                            {t('When I save')}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="schedule">
                            {t('At a set time')}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="draft">
                            {t('Keep as draft')}
                        </ToggleGroupItem>
                    </ToggleGroup>
                    {settings.publish_mode === 'schedule' && (
                        <Input
                            id={`${idPrefix}-publish`}
                            aria-invalid={
                                error('publish_at') ? true : undefined
                            }
                            type="datetime-local"
                            className="max-w-60"
                            value={settings.publish_at}
                            onChange={(e) =>
                                onChange({ publish_at: e.target.value })
                            }
                            aria-label={t('Publish at')}
                            required
                        />
                    )}
                    {settings.publish_mode === 'draft' && (
                        <p className="text-xs text-muted-foreground">
                            {t('Students do not see it until you publish.')}
                        </p>
                    )}
                    {publishNote && (
                        <p className="text-xs text-muted-foreground">
                            {publishNote}
                        </p>
                    )}
                    <InputError message={error('publish_at')} />
                </Row>
            )}

            <Row label={t('Due')} htmlFor={`${idPrefix}-due`}>
                <div className="flex w-full flex-wrap items-center gap-2">
                    <Input
                        id={`${idPrefix}-due`}
                        aria-invalid={error('due_at') ? true : undefined}
                        type="datetime-local"
                        className="max-w-60"
                        value={settings.due_at}
                        onChange={(e) =>
                            onChange({
                                due_at: e.target.value,
                                // "Close at the due time" needs a due time.
                                ...(e.target.value === '' &&
                                settings.close_mode === 'at_due'
                                    ? { close_mode: 'none' as const }
                                    : {}),
                            })
                        }
                    />
                    {hasDue ? (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                                onChange({
                                    due_at: '',
                                    ...(settings.close_mode === 'at_due'
                                        ? { close_mode: 'none' as const }
                                        : {}),
                                })
                            }
                        >
                            {t('No due date')}
                        </Button>
                    ) : (
                        <span className="text-xs text-muted-foreground">
                            {t('No due date')}
                        </span>
                    )}
                </div>
                <InputError message={error('due_at')} />
            </Row>

            <Row
                label={t('Stop taking submissions')}
                htmlFor={`${idPrefix}-close`}
            >
                <ToggleGroup
                    type="single"
                    size="sm"
                    variant="outline"
                    value={settings.close_mode}
                    onValueChange={(v) =>
                        v && onChange({ close_mode: v as CloseMode })
                    }
                    aria-label={t('Stop taking submissions')}
                >
                    <ToggleGroupItem value="none">
                        {t('Never (late work allowed)')}
                    </ToggleGroupItem>
                    {/* Offered only once there is a due time to close at. */}
                    {hasDue && (
                        <ToggleGroupItem value="at_due">
                            {t('At the due time')}
                        </ToggleGroupItem>
                    )}
                    <ToggleGroupItem value="custom">
                        {t('On a set date')}
                    </ToggleGroupItem>
                </ToggleGroup>
                {settings.close_mode === 'custom' && (
                    <Input
                        id={`${idPrefix}-close`}
                        aria-invalid={error('closes_at') ? true : undefined}
                        type="datetime-local"
                        className="max-w-60"
                        value={settings.closes_at}
                        onChange={(e) =>
                            onChange({ closes_at: e.target.value })
                        }
                        aria-label={t('Closes (no more submissions)')}
                        required
                    />
                )}
                {!hasDue && (
                    <p className="text-xs text-muted-foreground">
                        {t('Set a due date first to close at the due time.')}
                    </p>
                )}
                <InputError message={error('closes_at')} />
            </Row>
        </div>
    );
}

function Row({
    label,
    htmlFor,
    children,
}: {
    label: string;
    htmlFor: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-2 sm:grid-cols-[9rem_1fr] sm:items-start">
            <label htmlFor={htmlFor} className="pt-1.5 text-sm font-medium">
                {label}
            </label>
            <div className="grid justify-items-start gap-2">{children}</div>
        </div>
    );
}

function StatusBadge({ publication }: { publication: Publication | null }) {
    const t = useT();

    if (publication === null) {
        return null;
    }

    const labels: Record<PublishStatus, string> = {
        published: t('Published'),
        scheduled: t('Scheduled'),
        draft: t('Draft'),
    };

    return (
        <Badge
            variant={publication.status === 'published' ? 'success' : 'neutral'}
            size="sm"
        >
            {labels[publication.status]}
        </Badge>
    );
}

function BackToDraft({
    publication,
    onReverted,
}: {
    publication: Publication | null;
    onReverted?: (sections: SectionTarget[]) => void;
}) {
    const t = useT();
    const path = useInstitutionPath();

    if (publication?.status !== 'published') {
        return null;
    }

    // Not possible once someone has submitted, so say so instead of a button.
    if (publication.hasSubmissions) {
        return (
            <span className="text-xs text-muted-foreground">
                {t(
                    'Students have submitted, so this section cannot go back to draft.',
                )}
            </span>
        );
    }

    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
                router.post(
                    path(`publications/${publication.id}/draft`),
                    {},
                    {
                        preserveScroll: true,
                        // Saved now; the page needs no "Save" for this.
                        onSuccess: (page) =>
                            onReverted?.(
                                page.props.sections as SectionTarget[],
                            ),
                    },
                )
            }
        >
            <Undo2 aria-hidden="true" />
            {t('Back to draft')}
        </Button>
    );
}
