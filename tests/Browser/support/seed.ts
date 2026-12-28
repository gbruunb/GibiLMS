/**
 * Ids in the seeded demo data (php artisan migrate:fresh --seed), so tests do
 * not hunt for them. All in มหาวิทยาลัยทดสอบ, course CS101, Sec 1.
 */
export const seed = {
    institution: 'test-u',
    course: 1,
    /** แบบฝึกหัดที่ 1: four students submitted, waiting for grades. */
    exercise1: 1,
    exercise2: 3,
    midtermProject: 5,
    /** Quiz 1: พื้นฐาน Python */
    quiz1: 7,
    /** In Demo Institute of Technology (demo-tech), EN201 Group A. */
    essay1: 9,
} as const;

export const url = (path: string) => `/u/${seed.institution}/${path}`;
