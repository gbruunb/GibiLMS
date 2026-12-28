import type { SubmissionState } from '@/components/lms/submission-status';

export type InstitutionSummary = { id: number; slug: string; name: string };

export type Membership = InstitutionSummary & { role: 'admin' | 'member' };

export type EnrollmentRole = 'instructor' | 'ta' | 'student';

export type PublishStatus = 'draft' | 'scheduled' | 'published';

export type AttachmentData = {
    id: number;
    kind: 'file' | 'link';
    title: string;
    url: string | null;
    size: number | null;
};

export type WorkItem = {
    assignmentSectionId: number;
    title: string;
    course: string;
    institution: InstitutionSummary;
    dueAt: string | null;
    state: SubmissionState;
    late: boolean;
    missing: boolean;
    url: string;
};
