import { Head, router, useForm } from '@inertiajs/react';
import { Check, Copy, FileUp, RefreshCw, Send, UserMinus } from 'lucide-react';
import { useRef } from 'react';
import InputError from '@/components/input-error';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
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
    invitations: { id: number; email: string; role: string }[];
    importResult: {
        enrolled: number;
        invited: number;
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
                    description={`${section.course.code} ${section.course.title} · ${section.name}`}
                    back={{
                        href: path(`sections/${section.id}`),
                        label: section.name,
                    }}
                />

                {join && <JoinCard base={base} join={join} />}

                {can.manage && (
                    <div className="grid gap-8 md:grid-cols-2">
                        <InviteForm base={base} />
                        <ImportForm base={base} result={importResult} />
                    </div>
                )}

                <section aria-labelledby="roster-title" className="space-y-3">
                    <h2 id="roster-title" className="text-lg font-semibold">
                        {t('Roster')}{' '}
                        <span className="tabular text-muted-foreground">
                            {members.length}
                        </span>
                    </h2>
                    <div className="overflow-x-auto rounded-lg border bg-card">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t('Name')}</TableHead>
                                    <TableHead>{t('Student code')}</TableHead>
                                    <TableHead>{t('Role')}</TableHead>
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
                                {members.map((m) => (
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
                                                    size="icon"
                                                    aria-label={t(
                                                        'Remove :name',
                                                        { name: m.name },
                                                    )}
                                                    onClick={() => {
                                                        if (
                                                            window.confirm(
                                                                t(
                                                                    'Remove :name from this section? Their submitted work is kept.',
                                                                    {
                                                                        name: m.name,
                                                                    },
                                                                ),
                                                            )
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
                                                        className="size-4"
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
                            <ul className="divide-y rounded-lg border text-sm">
                                {invitations.map((i) => (
                                    <li
                                        key={i.id}
                                        className="flex items-center justify-between px-4 py-2.5"
                                    >
                                        <span>{i.email}</span>
                                        <Badge variant="outline">
                                            {roles[i.role]}
                                        </Badge>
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
            className="flex flex-col gap-6 rounded-lg border bg-card p-5 sm:flex-row"
        >
            <div
                className="size-40 shrink-0 rounded-md bg-white p-2 [&_svg]:size-full"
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
                    <p className="tabular mt-1 text-3xl font-semibold tracking-widest">
                        {join.code}
                    </p>
                    <p className="text-sm text-muted-foreground">
                        {t('Codes give the student role only.')}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void copy(join.url)}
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
                        onClick={() => {
                            if (
                                window.confirm(
                                    t(
                                        'Create a new code? The current code stops working at once.',
                                    ),
                                )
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
            className="space-y-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`${base}/invitations`, {
                    preserveScroll: true,
                    onSuccess: () => form.reset('email'),
                });
            }}
        >
            <h2 className="text-lg font-semibold">{t('Invite by email')}</h2>
            <div className="grid gap-2">
                <Label htmlFor="invite-email">{t('Email')}</Label>
                <Input
                    id="invite-email"
                    type="email"
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    required
                />
                <InputError message={form.errors.email} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="invite-role">{t('Role')}</Label>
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
            </div>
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
            className="space-y-3"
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
            <h2 className="text-lg font-semibold">{t('Import from CSV')}</h2>
            <p className="text-sm text-muted-foreground">
                {t(
                    'Columns: email, first_name, last_name, student_code. Existing accounts join at once; new emails get an invitation.',
                )}
            </p>
            <div className="grid gap-2">
                <Label htmlFor="csv">{t('CSV file')}</Label>
                <Input
                    ref={input}
                    id="csv"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) =>
                        form.setData('file', e.target.files?.[0] ?? null)
                    }
                />
                <InputError message={form.errors.file} />
            </div>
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
