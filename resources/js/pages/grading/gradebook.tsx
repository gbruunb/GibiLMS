import {
    Deferred,
    Head,
    Link,
    router,
    useForm,
    useRemember,
} from '@inertiajs/react';
import { Download, Info, Plus, Settings2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import InputError from '@/components/input-error';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { SortableHead } from '@/components/ui-kit/sortable-head';
import { TableSearch } from '@/components/ui-kit/table-search';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifyFirstError } from '@/lib/notify';
import { useInstitutionPath } from '@/lib/institution';
import { matchesSearch, useTableSort } from '@/lib/table-sort';
import type { SortValue } from '@/lib/table-sort';
import { cn } from '@/lib/utils';

type Cell = {
    submissionId: number | null;
    assignmentSectionId: number;
    state: string;
    missing: boolean;
    draft: string | null;
    released: string | null;
} | null;
type Gradebook = {
    assignments: {
        id: number;
        title: string;
        maxPoints: string | null;
        categoryId: number | null;
    }[];
    students: {
        id: number;
        name: string;
        email: string;
        studentCode: string | null;
        section: string;
        items: Record<number, Cell>;
        percent: string | null;
        letter: string | null;
    }[];
};
type Props = {
    course: {
        id: number;
        code: string;
        title: string;
        countMissingAsZero: boolean;
    };
    sections: { id: number; name: string }[];
    sectionId: number | null;
    gradebook?: Gradebook;
    categories: {
        id: number;
        name: string;
        weight: string;
        dropLowest: number;
    }[];
    scale: { letter: string; minPercent: string }[];
    can: { manage: boolean };
};

/** Students x assignments with status, released points and totals (GRD-5, GRD-6). */
export default function GradebookPage({
    course,
    sections,
    sectionId,
    gradebook,
    categories,
    scale,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const base = path(`courses/${course.id}`);

    return (
        <>
            <Head title={t('Gradebook')} />
            <PageBody>
                <PageHeader
                    title={t('Gradebook')}
                    eyebrow={
                        <>
                            <Badge className="tabular">{course.code}</Badge>
                            <span className="truncate">{course.title}</span>
                        </>
                    }
                    back={{ href: base, label: course.title }}
                    actions={
                        <>
                            {can.manage && (
                                <CategoriesDialog
                                    base={base}
                                    categories={categories}
                                />
                            )}
                            {can.manage && (
                                <ScaleDialog base={base} scale={scale} />
                            )}
                            <Button variant="outline" asChild>
                                <a
                                    href={`${base}/gradebook/export${sectionId ? `?section=${sectionId}` : ''}`}
                                >
                                    <Download aria-hidden="true" />
                                    {t('Export CSV')}
                                </a>
                            </Button>
                        </>
                    }
                />

                <div className="flex flex-wrap items-center gap-3">
                    <Select
                        value={sectionId ? String(sectionId) : 'all'}
                        onValueChange={(v) =>
                            router.get(
                                `${base}/gradebook`,
                                v === 'all' ? {} : { section: v },
                                { preserveState: true },
                            )
                        }
                    >
                        <SelectTrigger
                            className="w-56"
                            aria-label={t('Section')}
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                {t('All sections')}
                            </SelectItem>
                            {sections.map((s) => (
                                <SelectItem key={s.id} value={String(s.id)}>
                                    {s.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Badge variant="neutral" size="lg">
                        <Info aria-hidden="true" />
                        {t('Totals use released grades only.')}
                    </Badge>
                    <Badge
                        variant={
                            course.countMissingAsZero ? 'danger' : 'neutral'
                        }
                        size="lg"
                    >
                        {course.countMissingAsZero
                            ? t('Missing work counts as 0.')
                            : t('Missing work is left out of totals.')}
                    </Badge>
                </div>

                <Deferred
                    data="gradebook"
                    fallback={<ListPageSkeleton rows={6} />}
                >
                    {gradebook ? <Matrix gradebook={gradebook} /> : <></>}
                </Deferred>
            </PageBody>
        </>
    );
}

function Matrix({ gradebook }: { gradebook: Gradebook }) {
    const t = useT();
    const path = useInstitutionPath();
    const [query, setQuery] = useRemember('', 'gradebook-q');
    type Student = Gradebook['students'][number];
    const percent = (s: Student) =>
        s.percent === null ? null : Number(s.percent);
    const columns: Record<string, (s: Student) => SortValue> = {
        name: (s) => s.name,
        total: percent,
        grade: percent,
    };

    for (const a of gradebook.assignments) {
        columns[`a${a.id}`] = (s) => {
            const cell = s.items[a.id];
            const points = cell?.released ?? cell?.draft ?? null;

            return points === null ? null : Number(points);
        };
    }

    const { sorted, sort, toggle } = useTableSort(
        gradebook.students.filter((s) =>
            matchesSearch(query, s.name, s.email, s.studentCode),
        ),
        columns,
        { key: 'name', dir: 'asc' },
        'gradebook-sort',
    );

    return (
        <div className="space-y-3">
            <TableSearch
                value={query}
                onChange={setQuery}
                label={t('Search students')}
                placeholder={t('Name, email or student code')}
            />
            <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <SortableHead
                                sortKey="name"
                                sort={sort}
                                onSort={toggle}
                                className="sticky left-0 z-10 min-w-48 border-r"
                            >
                                {t('Student')}
                            </SortableHead>
                            {gradebook.assignments.map((a) => (
                                <SortableHead
                                    key={a.id}
                                    sortKey={`a${a.id}`}
                                    sort={sort}
                                    onSort={toggle}
                                    align="right"
                                    className="min-w-28 align-bottom"
                                >
                                    <span className="line-clamp-2 font-medium">
                                        {a.title}
                                    </span>
                                    <span className="tabular block text-xs font-normal text-muted-foreground">
                                        / {formatPoints(a.maxPoints)}
                                    </span>
                                </SortableHead>
                            ))}
                            <SortableHead
                                sortKey="total"
                                sort={sort}
                                onSort={toggle}
                                align="right"
                            >
                                {t('Total')}
                            </SortableHead>
                            <SortableHead
                                sortKey="grade"
                                sort={sort}
                                onSort={toggle}
                                align="right"
                            >
                                {t('Grade')}
                            </SortableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sorted.length === 0 && (
                            <TableRow>
                                <TableCell
                                    colSpan={gradebook.assignments.length + 3}
                                    className="py-10 text-center text-muted-foreground"
                                >
                                    {t('No student matches ":query".', {
                                        query: query.trim(),
                                    })}
                                </TableCell>
                            </TableRow>
                        )}
                        {sorted.map((s) => (
                            // One person can be in two sections of the course: a row per section.
                            <TableRow key={`${s.id}-${s.section}`}>
                                <TableCell className="sticky left-0 z-10 border-r bg-card">
                                    <p className="font-semibold">{s.name}</p>
                                    <p className="tabular text-xs text-muted-foreground">
                                        {s.studentCode ?? ''} {s.section}
                                    </p>
                                </TableCell>
                                {gradebook.assignments.map((a) => {
                                    const cell = s.items[a.id];

                                    if (!cell) {
                                        return (
                                            <TableCell
                                                key={a.id}
                                                className="text-right text-muted-foreground"
                                            >
                                                <span aria-hidden="true">
                                                    -
                                                </span>
                                                <span className="sr-only">
                                                    {t('Not assigned')}
                                                </span>
                                            </TableCell>
                                        );
                                    }

                                    // Text, not only color: EX, missing, draft marker (spec UX rules).
                                    const label =
                                        cell.state === 'excused'
                                            ? t('EX')
                                            : cell.released !== null
                                              ? formatPoints(cell.released)
                                              : cell.missing
                                                ? t('Missing')
                                                : cell.draft !== null
                                                  ? `${formatPoints(cell.draft)}*`
                                                  : cell.state === 'submitted'
                                                    ? t('To grade')
                                                    : '-';

                                    return (
                                        <TableCell
                                            key={a.id}
                                            className="tabular text-right"
                                        >
                                            {cell.submissionId ? (
                                                <Link
                                                    href={path(
                                                        `submissions/${cell.submissionId}/grade`,
                                                    )}
                                                    className={cn(
                                                        'inline-flex rounded-md px-1.5 py-0.5 font-medium transition-colors hover:bg-primary-soft hover:text-primary-soft-foreground',
                                                        cell.missing &&
                                                            'bg-status-missing-soft text-status-missing',
                                                        cell.state ===
                                                            'excused' &&
                                                            'bg-status-excused-soft text-status-excused',
                                                        cell.released ===
                                                            null &&
                                                            cell.draft !==
                                                                null &&
                                                            'text-muted-foreground',
                                                        cell.state ===
                                                            'submitted' &&
                                                            cell.draft ===
                                                                null &&
                                                            'bg-status-submitted-soft text-status-submitted',
                                                    )}
                                                >
                                                    {label}
                                                </Link>
                                            ) : (
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-md px-1.5 py-0.5',
                                                        cell.missing &&
                                                            'bg-status-missing-soft font-medium text-status-missing',
                                                    )}
                                                >
                                                    {label}
                                                </span>
                                            )}
                                        </TableCell>
                                    );
                                })}
                                <TableCell className="tabular text-right font-semibold">
                                    {s.percent !== null ? `${s.percent}%` : '-'}
                                </TableCell>
                                <TableCell className="text-right">
                                    {s.letter ? (
                                        <Badge
                                            variant="solid"
                                            className="min-w-7"
                                        >
                                            {s.letter}
                                        </Badge>
                                    ) : (
                                        '-'
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                <p className="border-t bg-surface px-4 py-2 text-xs text-muted-foreground">
                    {t('* draft grade, not visible to the student yet')}
                </p>
            </div>
        </div>
    );
}

function CategoriesDialog({
    base,
    categories,
}: {
    base: string;
    categories: Props['categories'];
}) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const form = useForm({
        categories: categories.map((c) => ({
            id: c.id as number | undefined,
            name: c.name,
            weight: c.weight,
            drop_lowest: c.dropLowest,
        })),
    });
    const total = form.data.categories.reduce(
        (sum, c) => sum + Number(c.weight || 0),
        0,
    );
    const set = (
        i: number,
        patch: Partial<(typeof form.data.categories)[number]>,
    ) =>
        form.setData(
            'categories',
            form.data.categories.map((c, j) =>
                j === i ? { ...c, ...patch } : c,
            ),
        );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <Settings2 aria-hidden="true" />
                    {t('Categories')}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('Grade categories')}</DialogTitle>
                    <DialogDescription>
                        {t(
                            'Weights must add up to 100. "Drop lowest" ignores that many of the weakest scores in the category.',
                        )}
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                    <div className="grid grid-cols-[1fr_5rem_6rem_2rem] gap-2 text-sm text-muted-foreground">
                        <span>{t('Name')}</span>
                        <span>{t('Weight %')}</span>
                        <span>{t('Drop lowest')}</span>
                        <span />
                    </div>
                    {form.data.categories.map((c, i) => (
                        <div
                            key={i}
                            className="grid grid-cols-[1fr_5rem_6rem_2rem] gap-2"
                        >
                            <Input
                                aria-label={t('Name')}
                                value={c.name}
                                onChange={(e) =>
                                    set(i, { name: e.target.value })
                                }
                            />
                            <Input
                                aria-label={t('Weight %')}
                                type="number"
                                min="0"
                                max="100"
                                value={c.weight}
                                onChange={(e) =>
                                    set(i, { weight: e.target.value })
                                }
                            />
                            <Input
                                aria-label={t('Drop lowest')}
                                type="number"
                                min="0"
                                max="20"
                                value={c.drop_lowest}
                                onChange={(e) =>
                                    set(i, {
                                        drop_lowest: Number(e.target.value),
                                    })
                                }
                            />
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('Remove')}
                                onClick={() =>
                                    form.setData(
                                        'categories',
                                        form.data.categories.filter(
                                            (_, j) => j !== i,
                                        ),
                                    )
                                }
                            >
                                <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                        </div>
                    ))}
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                            form.setData('categories', [
                                ...form.data.categories,
                                {
                                    id: undefined,
                                    name: '',
                                    weight: '0',
                                    drop_lowest: 0,
                                },
                            ])
                        }
                    >
                        <Plus aria-hidden="true" />
                        {t('Add category')}
                    </Button>
                    <p
                        className={cn(
                            'tabular text-sm',
                            total !== 100 &&
                                form.data.categories.length > 0 &&
                                'text-status-missing',
                        )}
                    >
                        {t('Total: :total%', { total })}
                    </p>
                    <InputError
                        message={
                            (form.errors as Record<string, string>).categories
                        }
                    />
                </div>
                <DialogFooter>
                    <Button
                        onClick={() =>
                            form.put(`${base}/categories`, {
                                preserveScroll: true,
                                onSuccess: () => setOpen(false),
                                onError: notifyFirstError,
                            })
                        }
                        disabled={form.processing || !form.isDirty}
                    >
                        {t('Save')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function ScaleDialog({ base, scale }: { base: string; scale: Props['scale'] }) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const defaults = [
        ['A', '80'],
        ['B+', '75'],
        ['B', '70'],
        ['C+', '65'],
        ['C', '60'],
        ['D+', '55'],
        ['D', '50'],
        ['F', '0'],
    ];
    const form = useForm({
        scale: (scale.length
            ? scale.map((s) => [s.letter, s.minPercent])
            : defaults
        ).map(([letter, min_percent]) => ({ letter, min_percent })),
    });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline">{t('Grade scale')}</Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('Letter grades')}</DialogTitle>
                    <DialogDescription>
                        {t(
                            'A student gets the first letter whose minimum their total reaches.',
                        )}
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                    {form.data.scale.map((s, i) => (
                        <div
                            key={i}
                            className="grid grid-cols-[5rem_1fr] items-center gap-2"
                        >
                            <Input
                                aria-label={t('Letter')}
                                value={s.letter}
                                onChange={(e) =>
                                    form.setData(
                                        'scale',
                                        form.data.scale.map((x, j) =>
                                            j === i
                                                ? {
                                                      ...x,
                                                      letter: e.target.value,
                                                  }
                                                : x,
                                        ),
                                    )
                                }
                            />
                            <Input
                                aria-label={t('Minimum %')}
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={s.min_percent}
                                onChange={(e) =>
                                    form.setData(
                                        'scale',
                                        form.data.scale.map((x, j) =>
                                            j === i
                                                ? {
                                                      ...x,
                                                      min_percent:
                                                          e.target.value,
                                                  }
                                                : x,
                                        ),
                                    )
                                }
                            />
                        </div>
                    ))}
                </div>
                <DialogFooter>
                    <Button
                        onClick={() =>
                            form.put(`${base}/scale`, {
                                preserveScroll: true,
                                onSuccess: () => setOpen(false),
                                onError: notifyFirstError,
                            })
                        }
                        disabled={form.processing || !form.isDirty}
                    >
                        {t('Save')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
