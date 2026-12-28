import { Head, usePage } from '@inertiajs/react';
import { BareHeader } from '@/components/bare-header';
import {
    BadgeSection,
    ButtonSection,
    CardSection,
    FieldSection,
    FormSection,
} from '@/components/design-system/controls';
import {
    ErrorSection,
    StateSection,
    ToastSection,
} from '@/components/design-system/feedback-demo';
import {
    ColorSection,
    TypeSection,
} from '@/components/design-system/foundations';
import {
    AssignmentSection,
    GradebookSection,
    StatusSection,
} from '@/components/design-system/lms-demo';

/** Local-only catalogue of every design token and component (docs/design-system.md). */
export default function DesignSystem() {
    const { name } = usePage().props;

    return (
        <div className="min-h-svh">
            <Head title="Design System" />
            <BareHeader name={name} />
            <main className="mx-auto max-w-5xl divide-y px-4 pb-24 sm:px-6">
                <div className="pb-6">
                    <h1 className="mt-6 text-2xl font-semibold">
                        Design System
                    </h1>
                    <p className="mt-1 text-muted-foreground">
                        ทุก token และ component ที่ใช้ในระบบ ดูได้เฉพาะเครื่องพัฒนา
                    </p>
                </div>
                <ColorSection />
                <TypeSection />
                <ButtonSection />
                <BadgeSection />
                <CardSection />
                <FieldSection />
                <FormSection />
                <StatusSection />
                <AssignmentSection />
                <GradebookSection />
                <ToastSection />
                <StateSection />
                <ErrorSection />
            </main>
        </div>
    );
}
