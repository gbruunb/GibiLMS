import { useForm } from '@inertiajs/react';
import { Lock, Send } from 'lucide-react';
import InputError from '@/components/input-error';
import { Comment } from '@/components/lms/comment';
import type { CommentData } from '@/components/lms/comment';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notifyFirstError } from '@/lib/notify';

/** Private comments: only the student and teaching staff (COM-1, purple surface). */
export function PrivateComments({
    publicationId,
    privateComments,
}: {
    publicationId: number;
    privateComments: CommentData[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ body: '' });

    return (
        <section
            aria-labelledby="private-title"
            className="space-y-3 rounded-xl border border-private/25 bg-private-soft p-4"
        >
            <div className="space-y-0.5">
                <h2
                    id="private-title"
                    className="flex items-center gap-2 font-semibold text-private"
                >
                    <Lock aria-hidden="true" className="size-4" />
                    {t('Private comments')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t('Only you and the teaching staff see these.')}
                </p>
            </div>
            <form
                className="space-y-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(
                        path(`assignments/${publicationId}/private-comments`),
                        {
                            preserveScroll: true,
                            onSuccess: () => form.reset(),
                            onError: notifyFirstError,
                        },
                    );
                }}
            >
                <Label htmlFor="private-body" className="sr-only">
                    {t('Private comment')}
                </Label>
                <Textarea
                    id="private-body"
                    rows={2}
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    aria-invalid={!!form.errors.body || undefined}
                />
                <InputError message={form.errors.body} />
                <Button
                    size="sm"
                    type="submit"
                    disabled={form.data.body.trim() === ''}
                >
                    <Send aria-hidden="true" />
                    {t('Send privately')}
                </Button>
            </form>
            {/* Newest first under the box, so the box stays in place. */}
            {[...privateComments].reverse().map((c) => (
                <Comment key={c.id} comment={c} />
            ))}
        </section>
    );
}
