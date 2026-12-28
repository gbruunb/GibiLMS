import { Head, Link, router } from '@inertiajs/react';
import {
    BookOpen,
    Clock,
    Eye,
    Layers,
    Pencil,
    Undo2,
    Users,
} from 'lucide-react';
import { AttachmentList } from '@/components/lms/attachment-list';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ask } from '@/lib/ask';
import { formatDateTime } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import type { AttachmentData } from '@/types';

type Props = {
    course: { id: number; code: string; title: string };
    material: {
        id: number;
        title: string;
        html: string | null;
        unit: string | null;
        published: boolean;
        publishedAt: string | null;
        updatedAt: string;
        author: string | null;
        sections: string[] | null;
        attachments: AttachmentData[];
    };
    can: { manage: boolean };
};

/** One material: its text, then its files and links. */
export default function MaterialShow({ course, material, can }: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const empty = !material.html && material.attachments.length === 0;

    return (
        <>
            <Head title={material.title} />
            <PageBody>
                <PageHeader
                    title={material.title}
                    eyebrow={
                        <>
                            <Badge className="tabular">{course.code}</Badge>
                            <span className="truncate">{course.title}</span>
                        </>
                    }
                    meta={
                        <>
                            <Badge variant="neutral">
                                <BookOpen aria-hidden="true" />
                                {t('Material')}
                            </Badge>
                            <Badge variant="neutral">
                                <Layers aria-hidden="true" />
                                {material.unit ?? t('Not in a unit')}
                            </Badge>
                            {material.sections && (
                                <Badge variant="neutral">
                                    <Users aria-hidden="true" />
                                    {material.sections.join(', ')}
                                </Badge>
                            )}
                            {!material.published && (
                                <Badge variant="warning">{t('Draft')}</Badge>
                            )}
                            <Badge variant="neutral">
                                <Clock aria-hidden="true" />
                                {t('Updated :date', {
                                    date: formatDateTime(material.updatedAt),
                                })}
                            </Badge>
                        </>
                    }
                    back={{
                        href: path(`courses/${course.id}`),
                        label: course.title,
                    }}
                    actions={
                        can.manage && (
                            <>
                                {material.published && (
                                    <Button
                                        variant="outline"
                                        onClick={async () => {
                                            if (
                                                await ask({
                                                    message: t(
                                                        'Move this material back to draft? Students will no longer see it until you publish it again.',
                                                    ),
                                                    confirmLabel:
                                                        t('Back to draft'),
                                                })
                                            ) {
                                                router.post(
                                                    path(
                                                        `materials/${material.id}/unpublish`,
                                                    ),
                                                    {},
                                                    { preserveScroll: true },
                                                );
                                            }
                                        }}
                                    >
                                        <Undo2 aria-hidden="true" />
                                        {t('Back to draft')}
                                    </Button>
                                )}
                                <Button variant="outline" asChild>
                                    <Link
                                        href={path(
                                            `materials/${material.id}/edit`,
                                        )}
                                    >
                                        <Pencil aria-hidden="true" />
                                        {t('Edit')}
                                    </Link>
                                </Button>
                            </>
                        )
                    }
                />

                <div className="max-w-3xl space-y-6">
                    {!material.published && (
                        // The draft notice carries the way out of it.
                        <div
                            role="note"
                            className="flex flex-col gap-3 rounded-lg bg-status-returned-soft px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                            <p>
                                {t(
                                    'Draft: only the teaching staff see this material.',
                                )}
                            </p>
                            {can.manage && (
                                <Button
                                    size="sm"
                                    className="self-start sm:self-auto"
                                    onClick={() =>
                                        router.post(
                                            path(
                                                `materials/${material.id}/publish`,
                                            ),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    <Eye aria-hidden="true" />
                                    {t('Publish to students')}
                                </Button>
                            )}
                        </div>
                    )}

                    {material.html && (
                        <article
                            className="markdown rounded-xl border bg-card p-5 shadow-xs sm:p-6"
                            dangerouslySetInnerHTML={{ __html: material.html }}
                        />
                    )}

                    {material.attachments.length > 0 && (
                        <section className="space-y-3 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
                            <AttachmentList
                                title={t('Files and links')}
                                items={material.attachments}
                            />
                        </section>
                    )}

                    {empty && (
                        <p className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
                            {t('This material has no content yet.')}
                        </p>
                    )}
                </div>
            </PageBody>
        </>
    );
}
