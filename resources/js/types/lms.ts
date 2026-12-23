import type { SubmissionState } from '@/components/lms/submission-status';

export type InstitutionSummary = { id: number; slug: string; name: string };

export type Membership = InstitutionSummary & { role: 'admin' | 'member' };

export type EnrollmentRole = 'instructor' | 'ta' | 'student';

export type PublishStatus = 'draft' | 'scheduled' | 'published';

export type SectionSummary = {
    id: number;
    name: string;
    course: { id: number; code: string; title: string };
    role: EnrollmentRole | null;
    archived: boolean;
};

export type AttachmentData = {
    id: number;
    kind: 'file' | 'drive' | 'link';
    title: string;
    url: string | null;
    size: number | null;
    driveUrl: string | null;
    driveMode: 'view' | 'copy' | null;
    fileId: number | null;
    /** Submitted Drive files: pending, ready or failed. */
    snapshot: string | null;
    snapshotError: string | null;
};

export type DriveCopyData = {
    id: number;
    title: string;
    status: 'pending' | 'ready' | 'failed';
    url: string | null;
    error: string | null;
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
