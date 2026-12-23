import { Head, usePage } from '@inertiajs/react';
import { BareHeader } from '@/components/bare-header';
import { ErrorView } from '@/components/feedback/error-view';
import type { ErrorStatus } from '@/components/feedback/error-view';

type Props = {
    status: ErrorStatus;
    homeUrl: string;
    loginUrl: string | null;
    retryAfter: string | null;
};

/** The one error page for every status (docs/backend-design.md section 9). */
export default function ErrorPage(props: Props) {
    const { name } = usePage().props;

    return (
        <div className="flex min-h-svh flex-col">
            <Head title={`${props.status}`} />
            <BareHeader name={name} />
            <main className="flex flex-1 items-center px-4 pb-16 sm:justify-center sm:px-6">
                <ErrorView {...props} />
            </main>
        </div>
    );
}
