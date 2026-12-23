import {
    Deferred,
    Head,
    Link,
    router,
    useForm,
    usePage,
} from '@inertiajs/react';
import { HardDrive, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import InputError from '@/components/input-error';
import { AccountIndicator } from '@/components/lms/account-indicator';
import { Comment } from '@/components/lms/comment';
import type { CommentData } from '@/components/lms/comment';
import { DueDate } from '@/components/lms/due-date';
import { FileUploader } from '@/components/lms/file-uploader';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { SubmissionTimeline } from '@/components/lms/submission-timeline';
import type { TimelineEvent } from '@/components/lms/submission-timeline';
import { VisibilityNote } from '@/components/lms/visibility-note';
import { PageBody, PageHeader } from '@/components/page-header';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import type { AttachmentData } from '@/types';
import type { UploadedFile } from '@/lib/upload';
import { AttachmentList } from '@/components/lms/attachment-list';
import { DrivePicker } from '@/components/lms/drive-picker';
import type { DrivePick } from '@/components/lms/drive-picker';
import type { DriveCopyData } from '@/types';

type Version = {
    id: number;
    number: number;
    submittedAt: string;
    receiptCode: string;
    text: string | null;
    attachments: AttachmentData[];
};
type Props = {
    assignment: {
        id: number;
        title: string;
        instructions: string | null;
        maxPoints: string | null;
        type: string;
        materials: AttachmentData[];
    };
    publication: {
        id: number;
        section: string;
        course: string;
        courseSectionId: number;
        dueAt: string | null;
        closesAt: string | null;
        closed: boolean;
    };
    submission: {
        id: number | null;
        state: SubmissionState;
        late: boolean;
        missing: boolean;
        canWithdraw: boolean;
        canSubmit: boolean;
        grade: { points: string; releasedAt: string } | null;
    };
    versions: Version[];
    timeline: TimelineEvent[];
    privateComments: CommentData[];
    publicComments?: CommentData[];
    driveCopies: DriveCopyData[];
    driveConnected: boolean;
};

/**
 * Assignment detail for students: status, due date, submit button and who can
 * see the work, first (spec screen table, P1, P10).
 */
export default function AssignmentShow(props: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const { auth } = usePage().props;
    const { assignment, publication, submission, versions } = props;

    return (
        <>
            <Head title={assignment.title} />
            <PageBody>
                <PageHeader
                    title={assignment.title}
                    description={`${publication.course} · ${publication.section}`}
                    back={{
                        href: path(`sections/${publication.courseSectionId}`),
                        label: publication.course,
                    }}
                />

                <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
                    <div className="space-y-8">
                        <section
                            aria-label={t('Status')}
                            className="flex flex-wrap items-center gap-x-5 gap-y-2"
                        >
                            <SubmissionStatus state={submission.state} />
                            {submission.missing && (
                                <SubmissionFlag flag="missing" />
                            )}
                            {submission.late && <SubmissionFlag flag="late" />}
                            {publication.dueAt ? (
                                <DueDate at={publication.dueAt} />
                            ) : (
                                <span className="text-sm text-muted-foreground">
                                    {t('No due date')}
                                </span>
                            )}
                            {submission.grade && (
                                <span className="tabular text-sm font-medium">
                                    {t('Score: :points / :max', {
                                        points: formatPoints(
                                            submission.grade.points,
                                        ),
                                        max: formatPoints(assignment.maxPoints),
                                    })}
                                </span>
                            )}
                        </section>

                        {assignment.instructions && (
                            <section aria-labelledby="instructions-title">
                                <h2 id="instructions-title" className="sr-only">
                                    {t('Instructions')}
                                </h2>
                                <p className="max-w-prose whitespace-pre-line">
                                    {assignment.instructions}
                                </p>
                            </section>
                        )}

                        {assignment.materials.length > 0 && (
                            <AttachmentList
                                title={t('Materials')}
                                items={assignment.materials}
                            />
                        )}

                        {submission.canSubmit ? (
                            <SubmitForm
                                publicationId={publication.id}
                                email={auth.user.email}
                                driveConnected={props.driveConnected}
                                driveCopies={props.driveCopies}
                            />
                        ) : (
                            publication.closed &&
                            submission.state === 'not_submitted' && (
                                <p className="rounded-lg bg-muted p-4 text-sm">
                                    {t(
                                        'This assignment is closed. Ask your instructor if you need more time.',
                                    )}
                                </p>
                            )
                        )}

                        {submission.canWithdraw && (
                            <WithdrawButton publicationId={publication.id} />
                        )}

                        {versions.length > 0 && (
                            <section
                                aria-labelledby="versions-title"
                                className="space-y-3"
                            >
                                <h2
                                    id="versions-title"
                                    className="text-lg font-semibold"
                                >
                                    {t('What you submitted')}
                                </h2>
                                <ul className="space-y-3">
                                    {versions.map((v) => (
                                        <li
                                            key={v.id}
                                            className="rounded-lg border bg-card p-4"
                                        >
                                            <p className="flex flex-wrap items-center gap-x-3 text-sm">
                                                <span className="font-medium">
                                                    {t('Version :n', {
                                                        n: v.number,
                                                    })}
                                                </span>
                                                <time
                                                    className="tabular text-muted-foreground"
                                                    dateTime={v.submittedAt}
                                                >
                                                    {formatDateTime(
                                                        v.submittedAt,
                                                    )}
                                                </time>
                                                <Link
                                                    href={path(
                                                        `receipts/${v.id}`,
                                                    )}
                                                    className="tabular ml-auto text-primary hover:underline"
                                                >
                                                    {v.receiptCode}
                                                </Link>
                                            </p>
                                            {v.text && (
                                                <p className="mt-2 text-sm whitespace-pre-line">
                                                    {v.text}
                                                </p>
                                            )}
                                            {v.attachments.length > 0 && (
                                                <div className="mt-3">
                                                    <AttachmentList
                                                        items={v.attachments}
                                                    />
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        <CommentsBlock
                            publicationId={publication.id}
                            submissionId={submission.id}
                            privateComments={props.privateComments}
                            publicComments={props.publicComments}
                        />
                    </div>

                    <aside className="space-y-3">
                        <h2 className="font-semibold">{t('Status history')}</h2>
                        {props.timeline.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                {t('Nothing submitted yet.')}
                            </p>
                        ) : (
                            <SubmissionTimeline events={props.timeline} />
                        )}
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

function SubmitForm({
    publicationId,
    email,
    driveConnected,
    driveCopies,
}: {
    publicationId: number;
    email: string;
    driveConnected: boolean;
    driveCopies: DriveCopyData[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [confirmEmpty, setConfirmEmpty] = useState(false);
    const [driveFiles, setDriveFiles] = useState<DrivePick[]>([]);

    const attachCopy = async (copy: DriveCopyData) => {
        const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);
        const res = await fetch(path(`drive/copies/${copy.id}`), {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-XSRF-TOKEN': m ? decodeURIComponent(m[1]) : '',
            },
        });

        if (res.ok) {
            const file = (await res.json()) as DrivePick;
            setDriveFiles((prev) => [...prev, file]);
        }
    };
    const form = useForm({
        text: '',
        files: [] as UploadedFile[],
        links: [] as { url: string; title: string }[],
    });

    const send = (allowEmpty: boolean) => {
        form.transform((data) => ({
            text: data.text,
            file_ids: [
                ...data.files.map((f) => f.id),
                ...driveFiles.map((f) => f.id),
            ],
            links: data.links.filter((l) => l.url.trim() !== ''),
            confirm_empty: allowEmpty,
        }));
        form.post(path(`assignments/${publicationId}/submit`), {
            preserveScroll: true,
            onError: (errors) => {
                if ('empty' in errors) {
                    setConfirmEmpty(true);
                }
            },
        });
    };

    const errors = form.errors as Record<string, string | undefined>;

    return (
        <section
            aria-labelledby="submit-title"
            className="space-y-5 rounded-lg border bg-card p-5"
        >
            <h2 id="submit-title" className="text-lg font-semibold">
                {t('Your work')}
            </h2>
            <AccountIndicator email={email} />
            <FileUploader
                value={form.data.files}
                onChange={(files) => form.setData('files', files)}
            />
            <div className="space-y-2">
                {driveCopies.length > 0 && (
                    <ul className="space-y-2">
                        {driveCopies.map((copy) => (
                            <li
                                key={`${copy.id}-${copy.title}`}
                                className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm"
                            >
                                <HardDrive
                                    aria-hidden="true"
                                    className="size-4 text-muted-foreground"
                                />
                                <span className="min-w-0 flex-1">
                                    {t('Your copy of :name', {
                                        name: copy.title,
                                    })}
                                    {copy.status === 'pending' && (
                                        <span className="block text-muted-foreground">
                                            {t(
                                                'Your copy is being made. Reload in a moment.',
                                            )}
                                        </span>
                                    )}
                                    {copy.status === 'failed' && (
                                        <span className="block text-status-missing">
                                            {t(
                                                'Your copy could not be made: :reason. Upload your work as a file instead.',
                                                { reason: copy.error ?? '' },
                                            )}
                                        </span>
                                    )}
                                </span>
                                {copy.url && (
                                    <a
                                        href={copy.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-primary hover:underline"
                                    >
                                        {t('Open in Google Drive')}
                                    </a>
                                )}
                                {copy.status === 'ready' &&
                                    !driveFiles.some(
                                        (f) => f.name === copy.title,
                                    ) && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                void attachCopy(copy)
                                            }
                                        >
                                            {t('Attach this copy')}
                                        </Button>
                                    )}
                            </li>
                        ))}
                    </ul>
                )}
                {driveFiles.length > 0 && (
                    <ul className="divide-y rounded-lg border text-sm">
                        {driveFiles.map((f) => (
                            <li
                                key={f.id}
                                className="flex items-center gap-3 px-3 py-2.5"
                            >
                                <HardDrive
                                    aria-hidden="true"
                                    className="size-4 text-muted-foreground"
                                />
                                <span className="min-w-0 flex-1 truncate">
                                    {f.name}
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-7"
                                    aria-label={t('Remove :name', {
                                        name: f.name,
                                    })}
                                    onClick={() =>
                                        setDriveFiles((prev) =>
                                            prev.filter((x) => x.id !== f.id),
                                        )
                                    }
                                >
                                    <Trash2
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
                <DrivePicker
                    connected={driveConnected}
                    onPicked={(files) =>
                        setDriveFiles((prev) => [...prev, ...files])
                    }
                />
                <p className="text-sm text-muted-foreground">
                    {t(
                        'A PDF copy of each Drive file is saved when you submit. You keep editing your own file as usual.',
                    )}
                </p>
            </div>
            <InputError message={errors.files} />

            <div className="space-y-2">
                {form.data.links.map((link, i) => (
                    <div key={i} className="flex items-center gap-2">
                        <Input
                            aria-label={t('Link')}
                            type="url"
                            placeholder="https://"
                            value={link.url}
                            onChange={(e) =>
                                form.setData(
                                    'links',
                                    form.data.links.map((l, j) =>
                                        j === i
                                            ? { ...l, url: e.target.value }
                                            : l,
                                    ),
                                )
                            }
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('Remove link')}
                            onClick={() =>
                                form.setData(
                                    'links',
                                    form.data.links.filter((_, j) => j !== i),
                                )
                            }
                        >
                            <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                    </div>
                ))}
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                        form.setData('links', [
                            ...form.data.links,
                            { url: '', title: '' },
                        ])
                    }
                >
                    <Plus aria-hidden="true" />
                    {t('Add a link')}
                </Button>
            </div>

            <div className="grid gap-2">
                <Label htmlFor="text">
                    {t('Text answer or note to the instructor')}
                </Label>
                <Textarea
                    id="text"
                    rows={4}
                    value={form.data.text}
                    onChange={(e) => form.setData('text', e.target.value)}
                />
            </div>

            <div className="flex flex-wrap items-center gap-4">
                <Button onClick={() => send(false)} disabled={form.processing}>
                    <Send aria-hidden="true" />
                    {t('Submit')}
                </Button>
                <VisibilityNote />
            </div>

            {/* SUB-2: warn before an empty submission. */}
            <AlertDialog open={confirmEmpty} onOpenChange={setConfirmEmpty}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Nothing is attached')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'Your instructor will see an empty submission. Submit anyway, or go back and attach your work.',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('Go back')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => send(true)}>
                            {t('Submit empty')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
}

function WithdrawButton({ publicationId }: { publicationId: number }) {
    const t = useT();
    const path = useInstitutionPath();
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button variant="outline" onClick={() => setOpen(true)}>
                <Undo2 aria-hidden="true" />
                {t('Withdraw submission')}
            </Button>
            {/* SUB-5: say what happens before confirming. */}
            <AlertDialog open={open} onOpenChange={setOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Withdraw this submission?')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'The status goes back to "Not submitted" and you must submit again before the due date. Your earlier version and receipt are kept.',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() =>
                                router.post(
                                    path(
                                        `assignments/${publicationId}/withdraw`,
                                    ),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {t('Withdraw')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

/** Class comments and private comments in separate, clearly marked areas (COM-1). */
function CommentsBlock({
    publicationId,
    submissionId,
    privateComments,
    publicComments,
}: {
    publicationId: number;
    submissionId: number | null;
    privateComments: CommentData[];
    publicComments?: CommentData[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const privateForm = useForm({ body: '' });
    const publicForm = useForm({ body: '' });

    return (
        <div className="grid gap-8 md:grid-cols-2">
            <section aria-labelledby="private-title" className="space-y-3">
                <h2 id="private-title" className="font-semibold">
                    {t('Private comments')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t('Only you and the teaching staff see these.')}
                </p>
                {privateComments.map((c) => (
                    <Comment key={c.id} comment={c} />
                ))}
                {submissionId !== null ? (
                    <form
                        className="space-y-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            privateForm.post(
                                path(`submissions/${submissionId}/comments`),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => privateForm.reset(),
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
                            value={privateForm.data.body}
                            onChange={(e) =>
                                privateForm.setData('body', e.target.value)
                            }
                        />
                        <Button
                            size="sm"
                            type="submit"
                            disabled={privateForm.data.body.trim() === ''}
                        >
                            {t('Send privately')}
                        </Button>
                    </form>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'You can comment privately after you open or submit this assignment.',
                        )}
                    </p>
                )}
            </section>
            <section aria-labelledby="public-title" className="space-y-3">
                <h2 id="public-title" className="font-semibold">
                    {t('Class comments')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t('Everyone in the class sees these.')}
                </p>
                <Deferred
                    data="publicComments"
                    fallback={<ListPageSkeleton rows={1} />}
                >
                    <>
                        {(publicComments ?? []).map((c) => (
                            <Comment key={c.id} comment={c} />
                        ))}
                    </>
                </Deferred>
                <form
                    className="space-y-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        publicForm.post(
                            path(`assignments/${publicationId}/comments`),
                            {
                                preserveScroll: true,
                                onSuccess: () => publicForm.reset(),
                            },
                        );
                    }}
                >
                    <Label htmlFor="public-body" className="sr-only">
                        {t('Class comment')}
                    </Label>
                    <Textarea
                        id="public-body"
                        rows={2}
                        value={publicForm.data.body}
                        onChange={(e) =>
                            publicForm.setData('body', e.target.value)
                        }
                    />
                    <Button
                        size="sm"
                        variant="outline"
                        type="submit"
                        disabled={publicForm.data.body.trim() === ''}
                    >
                        {t('Post to class')}
                    </Button>
                </form>
            </section>
        </div>
    );
}
