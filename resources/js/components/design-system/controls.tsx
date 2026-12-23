import { ChevronDown, Plus, Send, Trash2 } from 'lucide-react';
import { ShowcaseSection } from '@/components/design-system/showcase-section';
import { Button } from '@/components/ui/button';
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

const COURSES = Array.from(
    { length: 30 },
    (_, index) => `วิชาที่ ${index + 1} : การเขียนโปรแกรมเบื้องต้น`,
);

export function ButtonSection() {
    return (
        <ShowcaseSection
            id="buttons"
            title="ปุ่ม"
            description="ทุกปุ่มเปลี่ยนเคอร์เซอร์เป็นรูปมือตอน hover และเป็นรูปห้ามเมื่อกดไม่ได้"
        >
            <div className="flex flex-wrap items-center gap-3">
                <Button>
                    <Send aria-hidden="true" />
                    ส่งงาน
                </Button>
                <Button variant="outline">
                    <Plus aria-hidden="true" />
                    เพิ่มไฟล์
                </Button>
                <Button variant="secondary">บันทึกร่าง</Button>
                <Button variant="ghost">ยกเลิก</Button>
                <Button variant="destructive">
                    <Trash2 aria-hidden="true" />
                    ลบ
                </Button>
                <Button variant="link">ดูใบยืนยัน</Button>
                <Button disabled>กดไม่ได้</Button>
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
