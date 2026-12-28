import {
    AlarmClock,
    Award,
    CheckCheck,
    ChevronDown,
    ListTodo,
    Plus,
    Send,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ShowcaseSection } from '@/components/design-system/showcase-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Field } from '@/components/ui-kit/field';
import { StatCard } from '@/components/ui-kit/stat-card';

const COURSES = Array.from(
    { length: 30 },
    (_, index) => `วิชาที่ ${index + 1} : การเขียนโปรแกรมเบื้องต้น`,
);

export function ButtonSection() {
    return (
        <ShowcaseSection
            id="buttons"
            title="ปุ่ม"
            description="ทุกปุ่มมี 4 สถานะ: ปกติ, hover (สีเข้มขึ้น ปุ่มทึบมีเงาเพิ่ม), กด (จมลง 1px และย่อ 98%), focus (วงแหวน 3px) ปุ่มที่กดไม่ได้จะไม่มี effect และเคอร์เซอร์เป็นรูปห้าม"
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                    <Button>
                        <Send aria-hidden="true" />
                        ส่งงาน
                    </Button>
                    <Button variant="outline">
                        <Plus aria-hidden="true" />
                        เพิ่มไฟล์
                    </Button>
                    <Button variant="soft">เข้าชั้นเรียน</Button>
                    <Button variant="secondary">บันทึกร่าง</Button>
                    <Button variant="ghost">ยกเลิก</Button>
                    <Button variant="destructive">
                        <Trash2 aria-hidden="true" />
                        ลบ
                    </Button>
                    <Button variant="link">ดูใบยืนยัน</Button>
                    <Button disabled>กดไม่ได้</Button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <Button size="sm">เล็ก</Button>
                    <Button>ปกติ</Button>
                    <Button size="lg">ใหญ่ (ปุ่มหลักของหน้า)</Button>
                    <Button size="icon" variant="outline" aria-label="เพิ่ม">
                        <Plus aria-hidden="true" />
                    </Button>
                </div>
            </div>
        </ShowcaseSection>
    );
}

export function BadgeSection() {
    return (
        <ShowcaseSection
            id="badges"
            title="Badge"
            description="ใช้บอกบทบาท สถานะ จำนวน หรือที่มา ใช้โทนอ่อนเป็นหลัก ใช้ solid เฉพาะตัวเลขที่ต้องเด่น สถานะมีจุดหรือไอคอนเสมอ"
        >
            <div className="flex flex-wrap items-center gap-2">
                <Badge>CS101</Badge>
                <Badge variant="solid">3 รอตรวจ</Badge>
                <Badge variant="neutral">Sec 1</Badge>
                <Badge variant="outline">10 คะแนน</Badge>
                <Badge variant="success" dot>
                    เปิด
                </Badge>
                <Badge variant="warning">ตั้งเวลาไว้</Badge>
                <Badge variant="danger">เลยกำหนด</Badge>
                <Badge variant="info">เผยแพร่แล้ว</Badge>
                <Badge variant="private">ผู้ช่วยสอน (TA)</Badge>
                <Badge size="sm" variant="neutral">
                    เล็ก
                </Badge>
                <Badge size="lg" variant="neutral">
                    ใหญ่
                </Badge>
            </div>
        </ShowcaseSection>
    );
}

export function CardSection() {
    return (
        <ShowcaseSection
            id="cards"
            title="การ์ดและตัวเลขสรุป"
            description="การ์ดหนึ่งใบต่อหนึ่งเรื่อง การ์ดที่กดได้ทั้งใบจะยกขึ้นตอน hover และจมตอนกด ตัวเลขสรุปวางบนสุดของหน้าเพื่อให้เห็นก่อน"
        >
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard
                        label="ต้องทำ"
                        value={4}
                        icon={ListTodo}
                        tone="primary"
                    />
                    <StatCard
                        label="เลยกำหนด"
                        value={1}
                        icon={AlarmClock}
                        tone="danger"
                    />
                    <StatCard
                        label="ครบกำหนดใน 7 วัน"
                        value={2}
                        icon={CheckCheck}
                        tone="warning"
                    />
                    <StatCard
                        label="ให้คะแนนแล้ว"
                        value={6}
                        icon={Award}
                        tone="success"
                    />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>การ์ดปกติ</CardTitle>
                            <CardDescription>
                                ใช้จัดกลุ่มเนื้อหาหนึ่งเรื่อง
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="text-sm">
                            เนื้อหาในการ์ด
                        </CardContent>
                    </Card>
                    <Card interactive tabIndex={0}>
                        <CardHeader>
                            <CardTitle>การ์ดที่กดได้</CardTitle>
                            <CardDescription>ลองชี้เมาส์และกดค้าง</CardDescription>
                        </CardHeader>
                        <CardContent className="text-sm">
                            ทั้งใบเป็นลิงก์
                        </CardContent>
                    </Card>
                </div>
            </div>
        </ShowcaseSection>
    );
}

export function FieldSection() {
    const [attempt, setAttempt] = useState(0);

    return (
        <ShowcaseSection
            id="fields"
            title="ช่องกรอกและข้อผิดพลาด"
            description="ข้อผิดพลาดของช่องใดช่องหนึ่งแสดงใต้ช่องนั้นพร้อมไอคอน ข้อผิดพลาดที่ไม่ได้เป็นของช่องใด (เช่น อีเมลหรือรหัสผ่านไม่ถูกต้อง) เป็น toast และทำกรอบแดงทุกช่องที่เกี่ยวข้องพร้อมสั่นเบาๆ"
        >
            <div className="grid max-w-md gap-5">
                <Field
                    label="อีเมล"
                    htmlFor="ds-email"
                    error={attempt > 0 ? 'กรอกอีเมลให้ถูกรูปแบบ' : undefined}
                >
                    <Input
                        id="ds-email"
                        key={attempt}
                        defaultValue="student@"
                        aria-invalid={attempt > 0 ? true : undefined}
                        data-shake={attempt > 0 ? '' : undefined}
                    />
                </Field>
                <Field
                    label="ชื่องาน"
                    htmlFor="ds-hint"
                    hint="นักศึกษาเห็นชื่อนี้ในหน้างานของฉัน"
                    optional="ไม่บังคับ"
                >
                    <Input id="ds-hint" />
                </Field>
                <div className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        onClick={() => setAttempt((n) => n + 1)}
                    >
                        จำลองกดส่งแล้วผิด
                    </Button>
                    <Button variant="ghost" onClick={() => setAttempt(0)}>
                        ล้าง
                    </Button>
                </div>
                <ToggleGroup
                    type="single"
                    defaultValue="instant"
                    aria-label="ตัวอย่าง segmented control"
                >
                    <ToggleGroupItem value="instant">ทันที</ToggleGroupItem>
                    <ToggleGroupItem value="digest">สรุปรายวัน</ToggleGroupItem>
                    <ToggleGroupItem value="off">ปิด</ToggleGroupItem>
                </ToggleGroup>
            </div>
        </ShowcaseSection>
    );
}

export function FormSection() {
    return (
        <ShowcaseSection
            id="forms"
            title="ฟอร์มและ dropdown"
            description="ทุกช่องมี label ที่มองเห็นได้ dropdown สูงไม่เกิน 20rem แล้ว scroll ภายใน list"
        >
            <div className="grid max-w-xl gap-6">
                <div className="grid gap-2">
                    <Label htmlFor="ds-title">ชื่องาน</Label>
                    <Input id="ds-title" defaultValue="รายงานบทที่ 3" />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="ds-note">ข้อความถึงผู้สอน</Label>
                    <Textarea
                        id="ds-note"
                        placeholder="เช่น แก้ตามที่อาจารย์แนะนำในหน้า 4 แล้ว"
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="ds-course">วิชา (30 รายการ)</Label>
                    <Select>
                        <SelectTrigger id="ds-course">
                            <SelectValue placeholder="เลือกวิชา" />
                        </SelectTrigger>
                        <SelectContent>
                            {COURSES.map((course) => (
                                <SelectItem key={course} value={course}>
                                    {course}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline">
                                เมนูยาว 30 รายการ
                                <ChevronDown aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                            <DropdownMenuLabel>ย้ายไปวิชา</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {COURSES.map((course) => (
                                <DropdownMenuItem key={course}>
                                    {course}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                <div className="flex items-center gap-3">
                    <Switch id="ds-digest" />
                    <Label htmlFor="ds-digest">รับสรุปรายวันทางอีเมล</Label>
                </div>
                <div className="flex items-center gap-3">
                    <Checkbox id="ds-agree" />
                    <Label htmlFor="ds-agree">ยืนยันว่าแนบไฟล์ครบแล้ว</Label>
                </div>
                <RadioGroup defaultValue="a" aria-label="ตัวอย่างข้อสอบ">
                    {['ก. 2', 'ข. 4', 'ค. 8'].map((choice, index) => (
                        <div key={choice} className="flex items-center gap-3">
                            <RadioGroupItem
                                value={String(index)}
                                id={`ds-choice-${index}`}
                            />
                            <Label htmlFor={`ds-choice-${index}`}>
                                {choice}
                            </Label>
                        </div>
                    ))}
                </RadioGroup>
            </div>
        </ShowcaseSection>
    );
}
