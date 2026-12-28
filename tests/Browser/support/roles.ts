/** Seeded accounts (database/seeders/DatabaseSeeder.php); every password is "password". */
export const roles = {
    platform: 'platform@gibilms.test',
    admin: 'admin@gibilms.test',
    teacher: 'teacher@gibilms.test',
    /** Sec 1 of CS101, and a student in Demo Institute of Technology too. */
    student: 'student@gibilms.test',
    /** Only in มหาวิทยาลัยทดสอบ, Sec 1. */
    student1: 'student1@gibilms.test',
    /** Sec 2 of CS101. */
    student2: 'student2@gibilms.test',
} as const;

export type Role = keyof typeof roles;

/** Where the signed-in browser state of a role is kept between tests. */
export const authFile = (role: Role) => `tests/Browser/.auth/${role}.json`;
