import { Inbox } from 'lucide-react';
import { ShowcaseSection } from '@/components/design-system/showcase-section';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorView } from '@/components/feedback/error-view';
import type { ErrorStatus } from '@/components/feedback/error-view';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { notify } from '@/lib/notify';

const ERROR_STATUSES: ErrorStatus[] = [401, 403, 404, 429, 500, 503];

export function ToastSection() {
    return (
        <ShowcaseSection
            id="toasts"
            title="Toast"
            description="มีปุ่มปิด ซ้อนเป็น stack และมีแถบนับถอยหลัง เอาเมาส์วางบน toast แล้วแถบจะหยุดพร้อมเวลาของ toast"
        >
            <div className="flex flex-wrap gap-3">
                <Button
                    variant="outline"
                    onClick={() =>
                        notify.success('ส่งงานแล้ว', {
                            description: 'เลขอ้างอิง GL-7Q2K-9XWD',
                        })
                    }
                >
                    สำเร็จ
                </Button>
                <Button
                    variant="outline"
                    onClick={() =>
                        notify.info('มีงานใหม่ในวิชา CS101', {
                            action: { label: 'เปิดงาน', onClick: () => {} },
                        })
                    }
                >
                    ข้อมูล
                </Button>
                <Button
                    variant="outline"
                    onClick={() =>
                        notify.warning('ยังไม่ได้แนบไฟล์', {
                            description: 'ส่งได้ แต่ผู้สอนจะเห็นเฉพาะข้อความ',
                        })
                    }
                >
                    เตือน
                </Button>
                <Button
                    variant="outline"
                    onClick={() =>
                        notify.error('ไฟล์ใหญ่เกิน 100 MB', {
                            description: 'ลดขนาดไฟล์หรือแนบเป็นลิงก์ Google Drive',
                        })
                    }
                >
                    ผิดพลาด
                </Button>
                <Button
                    variant="outline"
                    onClick={() => {
                        notify.success('บันทึกคำตอบข้อ 1 แล้ว');
                        notify.success('บันทึกคำตอบข้อ 2 แล้ว');
                        notify.info('เหลือเวลา 10 นาที');
                    }}
                >
                    หลายรายการพร้อมกัน
                </Button>
            </div>
        </ShowcaseSection>
    );
}

export function StateSection() {
    return (
        <ShowcaseSection
            id="states"
            title="สถานะว่าง กำลังโหลด และความคืบหน้า"
            description="Skeleton วิ่งช้า รอบละ 1.8 วินาที และหยุดนิ่งเมื่อผู้ใช้ตั้งค่าลดการเคลื่อนไหว"
        >
            <Tabs defaultValue="skeleton">
                <TabsList>
                    <TabsTrigger value="skeleton">กำลังโหลด</TabsTrigger>
                    <TabsTrigger value="empty">ว่าง</TabsTrigger>
                    <TabsTrigger value="progress">อัปโหลด</TabsTrigger>
                </TabsList>
                <TabsContent value="skeleton" className="mt-4">
                    <ListPageSkeleton rows={3} />
                </TabsContent>
                <TabsContent value="empty" className="mt-4">
                    <EmptyState
                        icon={Inbox}
                        title="ไม่มีงานค้าง"
                        description="งานใหม่จากทุกวิชาจะขึ้นที่นี่ทันทีที่ผู้สอนเผยแพร่"
                        action={<Button variant="outline">ดูงานที่ส่งแล้ว</Button>}
                    />
                </TabsContent>
                <TabsContent value="progress" className="mt-4 max-w-md">
                    <p className="text-sm">รายงานบทที่3.pdf</p>
                    <Progress
                        value={64}
                        className="mt-2"
                        aria-label="อัปโหลดแล้ว 64%"
                    />
                    <p className="tabular mt-1.5 text-sm text-muted-foreground">
                        16.0 MB จาก 25.0 MB เน็ตหลุดแล้วอัปต่อจากเดิมได้
                    </p>
                </TabsContent>
            </Tabs>
        </ShowcaseSection>
    );
}

export function ErrorSection() {
    return (
        <ShowcaseSection
            id="errors"
            title="หน้า error"
            description="เทมเพลตเดียวทุกสถานะ ปุ่มกลับหน้าแรกชี้ไป URL ที่ server เลือกให้ จึงไม่มีหน้าอื่นกระพริบ"
        >
            <Tabs defaultValue="404">
                <TabsList className="flex-wrap">
                    {ERROR_STATUSES.map((status) => (
                        <TabsTrigger key={status} value={String(status)}>
                            {status}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {ERROR_STATUSES.map((status) => (
                    <TabsContent
                        key={status}
                        value={String(status)}
                        className="mt-6 rounded-lg border p-6 sm:p-10"
                    >
                        <ErrorView
                            status={status}
                            homeUrl="/dev/design-system"
                            loginUrl="/login"
                            retryAfter="30"
                        />
                    </TabsContent>
                ))}
            </Tabs>
        </ShowcaseSection>
    );
}
