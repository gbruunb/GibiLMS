import { Lock } from 'lucide-react';
import { useT } from '@/lib/i18n';

/** Sits next to the submit button so students know who sees their work (P10). */
export function VisibilityNote() {
    const t = useT();

    return (
        <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Lock aria-hidden="true" className="size-3.5" />
            {t('Only the instructor and TAs see this')}
        </p>
    );
}
