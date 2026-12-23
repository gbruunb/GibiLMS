import { GraduationCap } from 'lucide-react';
import type { LucideProps } from 'lucide-react';

/**
 * Placeholder mark from lucide until GibiLMS has a real logo file.
 * Replace with the brand asset (and favicons) once it exists.
 */
export default function AppLogoIcon(props: LucideProps) {
    return <GraduationCap aria-hidden="true" strokeWidth={1.75} {...props} />;
}
