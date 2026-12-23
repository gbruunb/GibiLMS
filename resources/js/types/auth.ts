export type User = {
    id: number;
    first_name: string;
    last_name: string;
    /** Derived on the server: first name then last name. */
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    google_email: string | null;
    google_drive: boolean;
    is_platform_admin: boolean;
    locale: 'th' | 'en' | null;
};

export type Auth = {
    user: User;
};

export type Passkey = {
    id: number;
    first_name: string;
    last_name: string;
    /** Derived on the server: first name then last name. */
    name: string;
    authenticator: string | null;
    created_at_diff: string;
    last_used_at_diff: string | null;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
