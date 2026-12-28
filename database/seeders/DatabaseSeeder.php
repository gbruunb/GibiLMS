<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Assignments\Actions\PublishToSections;
use App\Modules\Assignments\Actions\SaveAssignment;
use App\Modules\Courses\Actions\CreateCourse;
use App\Modules\Courses\Actions\CreateSection;
use App\Modules\Courses\Actions\EnrollUser;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Section;
use App\Modules\Grading\Models\GradeCategory;
use App\Modules\Institutions\Actions\AddMember;
use App\Modules\Institutions\Enums\InstitutionRole;
use App\Modules\Institutions\Models\Institution;
use App\Modules\Quizzes\Actions\SaveQuestion;
use App\Modules\Quizzes\Actions\SaveQuiz;
use App\Modules\Submissions\Actions\SubmitAssignment;
use App\Support\Tenancy\Tenancy;
use Illuminate\Database\Seeder;

/**
 * Fictional data for development (spec: no real student data before a data
 * processing agreement). Every account's password is "password".
 *
 *   platform@gibilms.test   platform admin
 *   admin@gibilms.test      admin of มหาวิทยาลัยทดสอบ
 *   teacher@gibilms.test    instructor
 *   ta@gibilms.test         TA (student in another course)
 *   student@gibilms.test    student in both institutions
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $platform = $this->user('platform', 'ผู้ดูแล', 'ระบบกลาง', platformAdmin: true);
        $admin = $this->user('admin', 'อรทัย', 'ผู้ดูแล');
        $teacher = $this->user('teacher', 'สมศรี', 'ใจดี');
        $ta = $this->user('ta', 'ธนา', 'ช่วยสอน');
        $student = $this->user('student', 'สมชาย', 'มั่นเพียร');
        // Fixed names: the UAT script (docs/test.md) tells testers which name to press.
        $classmates = collect([
            'ธนพร กมลานันท์',
            'ธรรมศักดิ์ มหานิยม',
            'ธัญวิทย์ เก่งระดมยิง',
            'จารุวัฒน์ แก้วมณีงาม',
            'จิตรายุธ เจนพานิชย์สกุล',
            'กฤษฎา ไชยวัฒนา',
            'เจตพล เทพทัต',
            'คึกฤทธิ์ หงส์แก้ว',
            'ขวัญตา มณีน้อย',
            'อนุภัทร บุญมั่น',
            'พิมลรัตน์ ปืนครก',
            'ฉันทพล รักธรรม',
            'พรประภา จิตประสงค์',
            'กิรติกา เจริญเดช',
            'กนกนุช เก่งระดมยิง',
            'ปฏิพล กิจจานุรักษ์',
            'กนกพรรณ สัมพันธ์พงษ์',
            'ทิฐิพล นทีพิทักษ์',
            'ขวัญทิพย์ รัตนเดชากร',
            'จินดา ชอบนอนหงาย',
            'คำหยาด พึ่งสุข',
            'เตชินท์ กองการ',
            'คำรณ ปืนครก',
            'ชนิกานต์ ศรีสวัสดิ์',
        ])->map(function (string $name, int $i) {
            [$first, $last] = explode(' ', $name, 2);

            return $this->user('student'.($i + 1), $first, $last);
        });

        $first = Institution::query()->create(['name' => 'มหาวิทยาลัยทดสอบ', 'slug' => 'test-u', 'email_domains' => ['mail.test-u.ac.th'], 'locale' => 'th', 'settings' => [], 'status' => 'active']);
        $second = Institution::query()->create(['name' => 'Demo Institute of Technology', 'slug' => 'demo-tech', 'email_domains' => [], 'locale' => 'en', 'settings' => [], 'status' => 'active']);

        Tenancy::run($first, function () use ($admin, $teacher, $ta, $student, $classmates) {
            app(AddMember::class)->handle($admin, InstitutionRole::Admin);

            $course = app(CreateCourse::class)->handle($teacher, 'CS101', 'การเขียนโปรแกรมเบื้องต้น', 'Sec 1');
            $sec1 = $course->sections()->firstOrFail();
            $sec2 = app(CreateSection::class)->handle($course, 'Sec 2', $teacher);

            app(EnrollUser::class)->handle($sec1, $ta, EnrollmentRole::Ta);
            app(EnrollUser::class)->handle($sec1, $student, EnrollmentRole::Student, '6501001');
            $classmates->each(fn (User $u, int $i) => app(EnrollUser::class)->handle($i % 2 === 0 ? $sec1 : $sec2, $u, EnrollmentRole::Student, sprintf('65010%02d', $i + 2)));

            $homework = GradeCategory::query()->create(['course_id' => $course->id, 'name' => 'การบ้าน', 'weight' => 40, 'drop_lowest' => 1, 'position' => 0]);
            $projects = GradeCategory::query()->create(['course_id' => $course->id, 'name' => 'โครงงาน', 'weight' => 60, 'drop_lowest' => 0, 'position' => 1]);

            $save = app(SaveAssignment::class);
            $publish = app(PublishToSections::class);
            $both = fn (int $days) => [
                ['section_id' => $sec1->id, 'due_at' => now('Asia/Bangkok')->addDays($days)->setTime(23, 59)->toIso8601String()],
                ['section_id' => $sec2->id, 'due_at' => now('Asia/Bangkok')->addDays($days + 2)->setTime(23, 59)->toIso8601String()],
            ];

            $lab1 = $save->handle($course, ['title' => 'แบบฝึกหัดที่ 1: ตัวแปรและชนิดข้อมูล', 'instructions' => "เขียนโปรแกรมรับชื่อและอายุ แล้วพิมพ์ข้อความทักทาย\nส่งเป็นไฟล์ .py หรือ PDF", 'max_points' => 10, 'category_id' => $homework->id], $teacher);
            $publish->handle($lab1, $both(-3));
            $lab2 = $save->handle($course, ['title' => 'แบบฝึกหัดที่ 2: เงื่อนไข', 'instructions' => 'โจทย์ 5 ข้อในเอกสารประกอบ', 'max_points' => 10, 'category_id' => $homework->id], $teacher);
            $publish->handle($lab2, $both(2));
            $project = $save->handle($course, ['title' => 'โครงงานกลางภาค', 'instructions' => 'เสนอหัวข้อโครงงานพร้อมขอบเขตไม่เกิน 2 หน้า', 'max_points' => 30, 'category_id' => $projects->id], $teacher);
            $publish->handle($project, $both(10));

            $lab1Sec1 = $lab1->assignmentSections()->where('section_id', $sec1->id)->firstOrFail();
            app(SubmitAssignment::class)->handle($lab1Sec1, $student, 'ส่งงานครับ โค้ดอยู่ในข้อความนี้: print("สวัสดี")');
            foreach ($classmates->take(6) as $u) {
                if (Section::query()->whereKey($sec1->id)->whereHas('enrollments', fn ($q) => $q->where('user_id', $u->id))->exists()) {
                    app(SubmitAssignment::class)->handle($lab1Sec1, $u, 'คำตอบของฉัน');
                }
            }

            $quiz = app(SaveQuiz::class)->handle($course, ['title' => 'Quiz 1: พื้นฐาน Python', 'instructions' => 'ทำได้ 1 ครั้ง มีเวลา 20 นาที', 'time_limit_minutes' => 20, 'max_attempts' => 1, 'reveal_mode' => 'after_submit', 'category_id' => $homework->id], $teacher);
            $questions = app(SaveQuestion::class);
            $questions->handle($quiz, ['type' => 'single_choice', 'prompt' => 'คำสั่งใดใช้แสดงผลทางหน้าจอ', 'points' => 2, 'options' => [['label' => 'input()'], ['label' => 'print()', 'is_correct' => true], ['label' => 'len()']]]);
            $questions->handle($quiz, ['type' => 'multiple_choice', 'prompt' => 'ข้อใดเป็นชนิดข้อมูลใน Python', 'points' => 2, 'options' => [['label' => 'int', 'is_correct' => true], ['label' => 'str', 'is_correct' => true], ['label' => 'char']]]);
            $questions->handle($quiz, ['type' => 'true_false', 'prompt' => 'Python แยกตัวพิมพ์เล็กใหญ่', 'points' => 1, 'options' => [['label' => 'True', 'is_correct' => true]]]);
            $questions->handle($quiz, ['type' => 'short_text', 'prompt' => 'ฟังก์ชันที่คืนความยาวของ list ชื่ออะไร', 'points' => 1, 'accepted_answers' => ['len', 'len()']]);
            $questions->handle($quiz, ['type' => 'essay', 'prompt' => 'อธิบายความต่างของ for กับ while', 'points' => 4]);
            $publish->handle($quiz, $both(4));

            Announcement::query()->create(['section_id' => $sec1->id, 'author_id' => $teacher->id, 'kind' => 'announcement', 'body' => 'สัปดาห์หน้างดเรียนวันพุธ ให้ทำแบบฝึกหัดที่ 2 แทน', 'pinned_at' => now()]);
        });

        Tenancy::run($second, function () use ($student, $ta) {
            $owner = $this->user('teacher2', 'Alex', 'Morgan');
            $course = app(CreateCourse::class)->handle($owner, 'EN201', 'Academic Writing', 'Group A');
            $section = $course->sections()->firstOrFail();
            app(EnrollUser::class)->handle($section, $student, EnrollmentRole::Student);
            app(EnrollUser::class)->handle($section, $ta, EnrollmentRole::Student);

            $essay = app(SaveAssignment::class)->handle($course, ['title' => 'Essay 1: Argument', 'instructions' => '800 words.', 'max_points' => 20], $owner);
            app(PublishToSections::class)->handle($essay, [['section_id' => $section->id, 'due_at' => now('Asia/Bangkok')->addDay()->setTime(17, 0)->toIso8601String()]]);
        });

        unset($platform);
    }

    private function user(string $handle, string $first, string $last, bool $platformAdmin = false): User
    {
        $user = User::factory()->create([
            'first_name' => $first,
            'last_name' => $last,
            'email' => "{$handle}@gibilms.test",
        ]);
        $user->forceFill(['is_platform_admin' => $platformAdmin])->save();

        return $user;
    }
}
