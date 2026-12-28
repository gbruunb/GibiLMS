import { useRef } from 'react';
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
import { Phrases } from '@/components/ui-kit/phrases';
import { answer, useAsk } from '@/lib/ask';
import type { AskOptions } from '@/lib/ask';
import { useT } from '@/lib/i18n';

/** Renders the questions from `ask()`. Mounted once per layout. */
export function AskDialog() {
    const t = useT();
    const current = useAsk();
    // Keep the text while the dialog fades out.
    const shown = useRef<AskOptions>({ message: '' });

    if (current.open) {
        shown.current = current;
    }

    const { message, confirmLabel, destructive } = shown.current;

    return (
        <AlertDialog
            open={current.open}
            onOpenChange={(open) => !open && answer(false)}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        <Phrases>{message}</Phrases>
                    </AlertDialogTitle>
                    <AlertDialogDescription className="sr-only">
                        {message}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel variant="ghost">
                        {t('Cancel')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant={destructive ? 'destructive' : 'default'}
                        onClick={() => answer(true)}
                    >
                        {confirmLabel ?? t('Confirm')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
