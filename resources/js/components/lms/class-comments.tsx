import { Deferred, router, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Comment } from '@/components/lms/comment';
import type { CommentData } from '@/components/lms/comment';
import { Section } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notifyFirstError } from '@/lib/notify';

/** Class comments: everyone in the class sees them (COM-1). */
export function ClassComments({
    publicationId,
    publicComments,
}: {
    publicationId: number;
    publicComments?: CommentData[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ body: '' });

    return (
        <Section
            id="public-title"
            title={t('Class comments')}
            description={t('Everyone in the class sees these.')}
        >
            <div className="space-y-3">
                <form
                    className="flex items-start gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(
                            path(`assignments/${publicationId}/comments`),
                            {
                                preserveScroll: true,
                                onSuccess: () => form.reset(),
                                onError: notifyFirstError,
                            },
                        );
                    }}
                >
                    <Label htmlFor="public-body" className="sr-only">
                        {t('Class comment')}
                    </Label>
                    <div className="min-w-0 flex-1 space-y-1">
                        <Textarea
                            id="public-body"
                            rows={1}
                            className="min-h-10"
                            placeholder={t('Add a class comment')}
                            value={form.data.body}
                            onChange={(e) =>
                                form.setData('body', e.target.value)
                            }
                            aria-invalid={!!form.errors.body || undefined}
                        />
                        <InputError message={form.errors.body} />
                    </div>
                    <Button
                        variant="outline"
                        type="submit"
                        disabled={form.data.body.trim() === ''}
                    >
                        {t('Post to class')}
                    </Button>
                </form>
                {/* Newest first under the box, so the box stays in place. */}
                <Deferred
                    data="publicComments"
                    fallback={<Skeleton className="h-16 w-full" />}
                >
                    <>
                        {[...(publicComments ?? [])].reverse().map((c) => (
                            <Comment
                                key={c.id}
                                comment={c}
                                onDelete={() =>
                                    router.delete(
                                        path(`class-comments/${c.id}`),
                                        {
                                            preserveScroll: true,
                                        },
                                    )
                                }
                            />
                        ))}
                    </>
                </Deferred>
            </div>
        </Section>
    );
}
