import type { Auth } from '@/types/auth';
import type { InstitutionSummary, Membership } from '@/types/lms';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            currentInstitution: InstitutionSummary | null;
            memberships: Membership[];
            lastInstitutionId: number | null;
            locale: 'th' | 'en';
            unreadNotifications: number;
            translations: Record<string, string>;
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
