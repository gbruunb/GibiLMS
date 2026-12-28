import { Head, router, useForm, useRemember } from '@inertiajs/react';
import {
    Check,
    Copy,
    FileUp,
    Paperclip,
    RefreshCw,
    Send,
    UserMinus,
} from 'lucide-react';
import { useRef } from 'react';
import { FileName } from '@/components/lms/file-name';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { RevokeInvitation } from '@/components/revoke-invitation';
import { Field } from '@/components/ui-kit/field';
import { SortableHead } from '@/components/ui-kit/sortable-head';
import { TableSearch } from '@/components/ui-kit/table-search';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useClipboard } from '@/hooks/use-clipboard';
import { notify } from '@/lib/notify';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { matchesSearch, useTableSort } from '@/lib/table-sort';
import type { EnrollmentRole } from '@/types';

type Member = {
    id: number;
    name: string;
    email: string;
    studentCode: string | null;
    role: EnrollmentRole;
    permissions: string[];
};
type Props = {
    section: {
        id: number;
        name: string;
        course: { id: number; code: string; title: string };
    };
    join: { code: string; enabled: boolean; url: string; qr: string } | null;
    members: Member[];
    invitations: {
        id: number;
        email: string;
        name: string | null;
        studentCode: string | null;
        role: string;
    }[];
    importResult: {
        enrolled: number;
        invited: number;
        waiting: number;
        errors: { row: number; reason: string }[];
    } | null;
    can: { manage: boolean };
};

/** Members and settings: code, QR, roster and invitations (CLS-1, CLS-2). */
export default function SectionMembers({
    section,
    join,
    members,
    invitations,
    importResult,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const base = path(`sections/${section.id}`);
    const roles: Record<string, string> = {
        instructor: t('Instructor'),
        ta: t('Teaching assistant'),
        student: t('Student'),
    };
    const [query, setQuery] = useRemember('', `members-${section.id}-q`);
    const roleOrder: Record<string, number> = {
        instructor: 0,
        ta: 1,
        student: 2,
    };
    const {
        sorted: shownMembers,
        sort,
        toggle,
    } = useTableSort(
        members.filter((m) =>
            matchesSearch(query, m.name, m.email, m.studentCode),
        ),
        {
            name: (m) => m.name,
            code: (m) => m.studentCode,
            role: (m) => roleOrder[m.role] ?? 3,
        },
        { key: 'role', dir: 'asc' },
        `members-${section.id}-sort`,
    );
    const taPermissions = [
        ['manage_content', t('Edit assignments and quizzes')],
        ['release_grades', t('Release grades')],
        ['excuse', t('Excuse work')],
    ] as const;

    return (
        <>
            <Head title={t('Members')} />
            <PageBody>
                <PageHeader
                    title={t('Members')}
                    eyebrow={
                        <>
                            <Badge className="tabular">
                                {section.course.code}
                            </Badge>
                            <span className="truncate">
                                {section.course.title}
                            </span>
                            <Badge variant="neutral" size="sm">
                                {section.name}
                            </Badge>
                        </>
                    }
                    back={{
                        href: path(`sections/${section.id}`),
                        label: section.name,
                    }}
                />

                {join && <JoinCard base={base} join={join} />}

                {can.manage && (
                    <div className="grid gap-4 md:grid-cols-2">
                        <InviteForm base={base} />
                        <ImportForm base={base} result={importResult} />
                    </div>
                )}

                <section aria-labelledby="roster-title" className="space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2
                            id="roster-title"
                            className="flex items-center gap-2 text-lg font-semibold"
                        >
                            {t('Roster')}
                            <Badge variant="neutral" className="tabular">
                                {members.length}
                            </Badge>
                        </h2>
                        <TableSearch
                            value={query}
                            onChange={setQuery}
                            label={t('Search members')}
                            placeholder={t('Name, email or student code')}
                        />
                    </div>
                    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <SortableHead
                                        sortKey="name"
                                        sort={sort}
                                        onSort={toggle}
                                    >
                                        {t('Name')}
                                    </SortableHead>
                                    <SortableHead
                                        sortKey="code"
                                        sort={sort}
                                        onSort={toggle}
                                    >
                                        {t('Student code')}
                                    </SortableHead>
                                    <SortableHead
                                        sortKey="role"
                                        sort={sort}
                                        onSort={toggle}
                                    >
                                        {t('Role')}
                                    </SortableHead>
                                    {can.manage && (
                                        <TableHead>
                                            <span className="sr-only">
                                                {t('Actions')}
                                            </span>
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {shownMembers.length === 0 && (
                                    <TableRow>
                                        <TableCell
                                            colSpan={can.manage ? 4 : 3}
                                            className="py-10 text-center text-muted-foreground"
                                        >
                                            {t('No member matches ":query".', {
                                                query: query.trim(),
                                            })}
                                        </TableCell>
                                    </TableRow>
                                )}
                                {shownMembers.map((m) => (
                                    <TableRow key={m.id}>
                                        <TableCell>
                                            <p className="font-medium">
                                                {m.name}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {m.email}
                                            </p>
                                        </TableCell>
                                        <TableCell className="tabular">
                                            {m.studentCode ?? '-'}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    m.role === 'student'
                                                        ? 'outline'
                                                        : 'secondary'
                                                }
                                            >
                                                {roles[m.role]}
                                            </Badge>
                                            {can.manage && m.role === 'ta' && (
                                                <fieldset className="mt-2 space-y-1.5">
                                                    <legend className="sr-only">
                                                        {t(
                                                            'TA permissions for :name',
                                                            { name: m.name },
                                                        )}
                                                    </legend>
                                                    {taPermissions.map(
                                                        ([key, label]) => (
                                                            <label
                                                                key={key}
                                                                className="flex items-center gap-2 text-sm"
                                                            >
                                                                <Checkbox
                                                                    checked={m.permissions.includes(
                                                                        key,
                                                                    )}
                                                                    onCheckedChange={(
                                                                        checked,
                                                                    ) =>
                                                                        router.patch(
                                                                            `${base}/members/${m.id}`,
                                                                            {
                                                                                permissions:
                                                                                    checked
                                                                                        ? [
                                                                                              ...m.permissions,
                                                                                              key,
                                                                                          ]
                                                                                        : m.permissions.filter(
                                                                                              (
                                                                                                  p,
                                                                                              ) =>
                                                                                                  p !==
                                                                                                  key,
                                                                                          ),
                                                                            },
                                                                            {
                                                                                preserveScroll: true,
                                                                            },
                                                                        )
                                                                    }
                                                                />
                                                                {label}
                                                            </label>
                                                        ),
                                                    )}
                                                </fieldset>
                                            )}
                                        </TableCell>
                                        {can.manage && (
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="ghost"
                                                    className="hover:bg-destructive-soft"
                                                    size="icon"
                                                    aria-label={t(
                                                        'Remove :name',
                                                        { name: m.name },
                                                    )}
                                                    onClick={async () => {
                                                        if (
                                                            await ask({
                                                                message: t(
                                                                    'Remove :name from this section? Their submitted work is kept.',
                                                                    {
                                                                        name: m.name,
                                                                    },
                                                                ),
                                                                confirmLabel: t(
                                                                    'Remove :name',
                                                                    {
                                                                        name: m.name,
                                                                    },
                                                                ),
                                                                destructive: true,
                                                            })
                                                        ) {
                                                            router.delete(
                                                                `${base}/members/${m.id}`,
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            );
                                                        }
                                                    }}
                                                >
                                                    <UserMinus
                                                        aria-hidden="true"
                                                        className="size-4 text-destructive"
                                                    />
                                                </Button>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    {invitations.length > 0 && (
                        <div className="space-y-2">
                            <h3 className="font-medium">
                                {t('Waiting for acceptance')}
                            </h3>
                            <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm shadow-xs">
                                {invitations.map((i) => (
                                    <li
                                        key={i.id}
                                        className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
                                    >
                                        <div className="min-w-0 basis-full wrap-anywhere sm:flex-1 sm:basis-0">
                                            <p>{i.name ?? i.email}</p>
                                            {(i.name || i.studentCode) && (
                                                <p className="flex flex-wrap gap-x-3 text-muted-foreground">
                                                    {i.name && (
                                                        <span>{i.email}</span>
                                                    )}
                                                    {i.studentCode && (
                                                        <span className="tabular">
                                                            {i.studentCode}
                                                        </span>
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                        <Badge variant="outline">
                                            {roles[i.role]}
                                        </Badge>
                                        <RevokeInvitation
                                            url={`${base}/invitations/${i.id}`}
                                            email={i.email}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            </PageBody>
        </>
    );
}

function JoinCard({
    base,
    join,
}: {
    base: string;
    join: NonNullable<Props['join']>;
}) {
    const t = useT();
    const [copied, copy] = useClipboard();

    return (
        <section
            aria-labelledby="join-title"
            className="flex flex-col gap-6 rounded-xl border bg-card p-5 shadow-xs sm:flex-row"
        >
            <div
                className="size-40 shrink-0 rounded-xl border bg-white p-2.5 [&_svg]:size-full"
                role="img"
                aria-label={t('QR code to join')}
                // Server-generated QR code SVG for the join link (CLS-1).
                dangerouslySetInnerHTML={{ __html: join.qr }}
            />
            <div className="min-w-0 flex-1 space-y-4">
                <div>
                    <h2 id="join-title" className="font-semibold">
                        {t('Join code')}
                    </h2>
                    <p className="tabular mt-2 inline-block rounded-lg bg-surface px-3 py-1.5 text-3xl font-semibold tracking-[0.25em]">
                        {join.code}
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {t('Codes give the student role only.')}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            void copy(join.url);
                            notify.success(t('Invite link copied'));
                        }}
                    >
                        {copied === join.url ? (
                            <Check aria-hidden="true" />
                        ) : (
                            <Copy aria-hidden="true" />
                        )}
                        {copied === join.url
                            ? t('Copied')
                            : t('Copy invite link')}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                            if (
                                await ask({
                                    message: t(
                                        'Create a new code? The current code stops working at once.',
                                    ),
                                    confirmLabel: t('New code'),
                                })
                            ) {
                                router.post(
                                    `${base}/join-code`,
                                    {},
                                    { preserveScroll: true },
                                );
                            }
                        }}
                    >
                        <RefreshCw aria-hidden="true" />
                        {t('New code')}
                    </Button>
                </div>
                <label className="flex items-center gap-2 text-sm">
                    <Switch
                        checked={join.enabled}
                        onCheckedChange={(enabled) =>
                            router.patch(
                                `${base}/join-code`,
                                { enabled },
                                { preserveScroll: true },
                            )
                        }
                    />
                    {join.enabled
                        ? t('Students can join with this code')
                        : t('Joining by code is closed')}
                </label>
            </div>
        </section>
    );
}

function InviteForm({ base }: { base: string }) {
    const t = useT();
    const form = useForm({ email: '', role: 'student' });

    return (
        <form
            className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`${base}/invitations`, {
                    preserveScroll: true,
                    onSuccess: () => form.reset('email'),
                });
            }}
        >
            <h2 className="flex items-center gap-2 font-semibold">
                <Send
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                />
                {t('Invite by email')}
            </h2>
            <Field
                label={t('Email')}
                htmlFor="invite-email"
                error={form.errors.email}
            >
                <Input
                    id="invite-email"
                    type="email"
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    required
                />
            </Field>
            <Field label={t('Role')} htmlFor="invite-role">
                <Select
                    value={form.data.role}
                    onValueChange={(v) => form.setData('role', v)}
                >
                    <SelectTrigger id="invite-role">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="student">{t('Student')}</SelectItem>
                        <SelectItem value="ta">
                            {t('Teaching assistant')}
                        </SelectItem>
                        <SelectItem value="instructor">
                            {t('Co-instructor')}
                        </SelectItem>
                    </SelectContent>
                </Select>
            </Field>
            <Button type="submit" disabled={form.processing}>
                <Send aria-hidden="true" />
                {t('Send invitation')}
            </Button>
        </form>
    );
}

function ImportForm({
    base,
    result,
}: {
    base: string;
    result: Props['importResult'];
}) {
    const t = useT();
    const input = useRef<HTMLInputElement>(null);
    const form = useForm<{ file: File | null }>({ file: null });

    return (
        <form
            className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`${base}/import`, {
                    preserveScroll: true,
                    forceFormData: true,
                    onSuccess: () => {
                        form.reset();
                        if (input.current) input.current.value = '';
                    },
                });
            }}
        >
            <h2 className="flex items-center gap-2 font-semibold">
                <FileUp
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                />
                {t('Import from CSV')}
            </h2>
            <p className="text-sm text-muted-foreground">
                {t(
                    'Columns: email, first_name, last_name, student_code. Accounts with a verified email join at once; everyone else gets an invitation.',
                )}
            </p>
            <Field label={t('CSV file')} htmlFor="csv" error={form.errors.file}>
                {/* The browser's own file box speaks English ("Choose File"): ours speaks Thai. */}
                <input
                    ref={input}
                    id="csv"
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(e) =>
                        form.setData('file', e.target.files?.[0] ?? null)
                    }
                />
                <div className="flex min-w-0 items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => input.current?.click()}
                    >
                        <Paperclip aria-hidden="true" />
                        {t('Choose a CSV file')}
                    </Button>
                    {form.data.file ? (
                        <FileName
                            name={form.data.file.name}
                            className="text-sm"
                        />
                    ) : (
                        <span className="text-sm text-muted-foreground">
                            {t('No file chosen')}
                        </span>
                    )}
                </div>
            </Field>
            <Button
                type="submit"
                variant="outline"
                disabled={form.processing || !form.data.file}
            >
                <FileUp aria-hidden="true" />
                {t('Import')}
            </Button>
            {result && (
                <div role="status" className="rounded-lg border p-4 text-sm">
                    <p>
                        {t(':enrolled added, :invited invited', {
                            enrolled: result.enrolled,
                            invited: result.invited,
                        })}
                    </p>
                    {result.waiting > 0 && (
                        <p className="mt-1 text-muted-foreground">
                            {t(':count already had an invitation', {
                                count: result.waiting,
                            })}
                        </p>
                    )}
                    {result.errors.length > 0 && (
                        <>
                            <p className="mt-2 font-medium text-status-missing">
                                {t(':count rows were skipped', {
                                    count: result.errors.length,
                                })}
                            </p>
                            <ul className="mt-1 space-y-1">
                                {result.errors.map((e) => (
                                    <li key={e.row}>
                                        <span className="tabular">
                                            {t('Row :row', { row: e.row })}
                                        </span>
                                        : {e.reason}
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>
            )}
        </form>
    );
}
