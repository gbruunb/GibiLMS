import { ShowcaseSection } from '@/components/design-system/showcase-section';
import { AccountIndicator } from '@/components/lms/account-indicator';
import { Comment } from '@/components/lms/comment';
import { DueDate } from '@/components/lms/due-date';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { SubmissionReceipt } from '@/components/lms/submission-receipt';
import { SubmissionTimeline } from '@/components/lms/submission-timeline';
import { VisibilityNote } from '@/components/lms/visibility-note';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

const STATES: SubmissionState[] = [
    'not_submitted',
    'submitted',
    'graded',
    'returned',
    'excused',
];

const inDays = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString();

export function StatusSection() {
    return (
        <ShowcaseSection
            id="status"
            title="สถานะงาน"
            description="สถานะหลัก 5 แบบ ส่วนส่งช้าและขาดส่งเป็นป้ายที่คำนวณจากกำหนดส่ง"
        >
            <div className="flex flex-wrap gap-3">
                {STATES.map((state) => (
                    <SubmissionStatus key={state} state={state} />
                ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-5">
                <SubmissionFlag flag="late" />
                <SubmissionFlag flag="missing" />
            </div>
            <div className="mt-6 space-y-2">
                <DueDate at={inDays(2)} />
                <br />
                <DueDate at={inDays(-0.2)} />
            </div>
        </ShowcaseSection>
    );
}

export function AssignmentSection() {
    return (
        <ShowcaseSection
            id="assignment"
            title="ส่วนประกอบหน้างาน"
            description="ตัวอย่างการประกอบหน้า รายละเอียดงานจาก component ย่อย"
        >
            <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
                <div className="space-y-6">
                    <AccountIndicator email="somchai@gmail.com" />
                    <AccountIndicator
                        email="somchai@gmail.com"
                        expectedEmail="6501234@mail.university.ac.th"
                        onSwitch={() => {}}
                    />
                    <SubmissionReceipt
                        submittedAt={inDays(-1)}
                        receiptCode="GL-7Q2K-9XWD"
                        files={[
                            { name: 'รายงานบทที่3.pdf', size: 2_400_000 },
                            { name: 'ภาคผนวก.xlsx', size: 86_000 },
                        ]}
                    />
                    <div className="flex flex-wrap items-center gap-4">
                        <Button>ส่งงาน</Button>
                        <VisibilityNote />
                    </div>
                    <div className="space-y-3">
                        <Comment
                            comment={{
                                id: 1,
                                author: 'อ.สมศรี ใจดี',
                                body: 'ใครยังไม่ได้ไฟล์ข้อมูล ดาวน์โหลดได้ในหน่วยที่ 3',
                                at: inDays(-0.1),
                                visibility: 'public',
                            }}
                        />
                        <Comment
                            comment={{
                                id: 2,
                                author: 'อ.สมศรี ใจดี',
                                body: 'ส่วนที่ 2 ยังขาดแหล่งอ้างอิง แก้แล้วส่งใหม่ได้ถึงวันศุกร์',
                                at: inDays(-0.05),
                                visibility: 'private',
                            }}
                        />
                    </div>
                </div>
                <div>
                    <h3 className="mb-4 text-base font-semibold">ประวัติสถานะ</h3>
                    <SubmissionTimeline
                        events={[
                            {
                                id: 3,
                                toState: 'submitted',
                                actor: 'สมชาย มั่นเพียร',
                                at: inDays(-1),
                            },
                            {
                                id: 2,
                                toState: 'returned',
                                actor: 'อ.สมศรี ใจดี',
                                at: inDays(-2),
                                reason: 'ขาดแหล่งอ้างอิงในส่วนที่ 2',
                            },
                            {
                                id: 1,
                                toState: 'submitted',
                                actor: 'สมชาย มั่นเพียร',
                                at: inDays(-3),
                            },
                        ]}
                    />
                </div>
            </div>
        </ShowcaseSection>
    );
}

const ROWS: [string, SubmissionState, string][] = [
    ['สมชาย มั่นเพียร', 'graded', '18.50'],
    ['สมหญิง รักเรียน', 'submitted', ''],
    ['ณัฐวุฒิ ตั้งใจ', 'returned', ''],
    ['พิมพ์ชนก แสงทอง', 'excused', ''],
    ['ธนากร ศรีสุข', 'not_submitted', ''],
];

export function GradebookSection() {
    return (
        <ShowcaseSection
            id="gradebook"
            title="ตารางคะแนน"
            description="ตัวเลขใช้ tabular-nums ให้หลักตรงกัน สถานะยังเป็นข้อความคู่ไอคอน"
        >
            <div className="overflow-x-auto rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>นักศึกษา</TableHead>
                            <TableHead>สถานะ</TableHead>
                            <TableHead className="text-right">
                                คะแนน (เต็ม 20)
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {ROWS.map(([name, state, points]) => (
                            <TableRow key={name}>
                                <TableCell>{name}</TableCell>
                                <TableCell>
                                    <SubmissionStatus state={state} />
                                </TableCell>
                                <TableCell className="tabular text-right">
                                    {points || '-'}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </ShowcaseSection>
    );
}
