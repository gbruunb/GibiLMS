import { ShowcaseSection } from '@/components/design-system/showcase-section';

const SURFACES = [
    ['background', 'bg-background'],
    ['card', 'bg-card'],
    ['muted', 'bg-muted'],
    ['accent', 'bg-accent'],
    ['primary', 'bg-primary'],
    ['destructive', 'bg-destructive'],
    ['border', 'bg-border'],
    ['input (ขอบช่องกรอก)', 'bg-input'],
] as const;

const STATUS = [
    ['todo', 'bg-status-todo-soft', 'text-status-todo'],
    ['submitted', 'bg-status-submitted-soft', 'text-status-submitted'],
    ['graded', 'bg-status-graded-soft', 'text-status-graded'],
    ['returned', 'bg-status-returned-soft', 'text-status-returned'],
    ['excused', 'bg-status-excused-soft', 'text-status-excused'],
    ['late', 'bg-status-late-soft', 'text-status-late'],
    ['missing', 'bg-status-missing-soft', 'text-status-missing'],
    ['private', 'bg-private-soft', 'text-private'],
] as const;

export function ColorSection() {
    return (
        <ShowcaseSection
            id="colors"
            title="สี"
            description="สีหลักเป็นเขียวอมฟ้าโทนเข้ม พื้นเป็นเทาอมฟ้าอ่อน สีสถานะใช้คู่กับไอคอนและข้อความเสมอ ทุกคู่ผ่าน contrast AA ทั้งโหมดสว่างและมืด"
        >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {SURFACES.map(([name, className]) => (
                    <div key={name}>
                        <div
                            className={`h-14 rounded-md border ${className}`}
                        />
                        <p className="mt-1.5 text-sm">{name}</p>
                    </div>
                ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {STATUS.map(([name, soft, text]) => (
                    <div
                        key={name}
                        className={`rounded-md px-3 py-2.5 text-sm font-medium ${soft} ${text}`}
                    >
                        {name}
                    </div>
                ))}
            </div>
        </ShowcaseSection>
    );
}

export function TypeSection() {
    return (
        <ShowcaseSection
            id="type"
            title="ตัวอักษร"
            description="IBM Plex Sans Thai Looped (แบบมีหัว) ทั้งระบบ ระยะบรรทัด 1.6 สำหรับเนื้อความ เพราะสระและวรรณยุกต์ไทยซ้อนเหนือและใต้บรรทัด"
        >
            <div className="space-y-4">
                <p className="text-2xl font-semibold">
                    หัวข้อหน้า 24 px ตัวหนา 600
                </p>
                <p className="text-xl font-semibold">หัวข้อส่วน 20 px ตัวหนา 600</p>
                <p className="text-base font-medium">หัวข้อย่อย 16 px ตัวหนา 500</p>
                <p className="max-w-prose text-base">
                    เนื้อความ 16 px นักศึกษาต้องรู้ว่ามีงานอะไรค้างได้จากหน้าแรก
                    โดยไม่ต้องเปิดทีละวิชา The quick brown fox jumps over the lazy
                    dog.
                </p>
                <p className="text-sm text-muted-foreground">
                    ข้อความรอง 14 px ใช้กับคำอธิบายและเวลา
                </p>
                <p className="tabular text-sm">
                    ตัวเลขในตาราง: 98.50 / 100.00 / 7.25 (tabular-nums)
                </p>
            </div>
        </ShowcaseSection>
    );
}
