import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';

type CategoryForm = {
    data: { module_id: string; category_id: string };
    setData: (key: 'module_id' | 'category_id', value: string) => void;
};

/** Unit and grade category pickers, shared with the quiz builder. */
export function ModuleAndCategory({
    form,
    modules,
    categories,
}: {
    form: CategoryForm;
    modules: { id: number; title: string }[];
    categories: { id: number; name: string }[];
}) {
    const t = useT();

    return (
        <>
            <div className="grid gap-2">
                <Label htmlFor="module">{t('Unit')}</Label>
                <Select
                    value={form.data.module_id}
                    onValueChange={(v) => form.setData('module_id', v)}
                >
                    <SelectTrigger id="module">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="none">
                            {t('Not in a unit')}
                        </SelectItem>
                        {modules.map((m) => (
                            <SelectItem key={m.id} value={String(m.id)}>
                                {m.title}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="category">{t('Grade category')}</Label>
                <Select
                    value={form.data.category_id}
                    onValueChange={(v) => form.setData('category_id', v)}
                >
                    <SelectTrigger id="category">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="none">{t('None')}</SelectItem>
                        {categories.map((c) => (
                            <SelectItem key={c.id} value={String(c.id)}>
                                {c.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </>
    );
}
