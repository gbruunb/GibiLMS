<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Section;
use Illuminate\Support\Facades\DB;

final class CreateSection
{
    public function __construct(private GenerateJoinCode $codes, private EnrollUser $enroll) {}

    public function handle(Course $course, string $name, User $instructor, ?int $termId = null): Section
    {
        return DB::transaction(function () use ($course, $name, $instructor, $termId) {
            $section = Section::query()->create([
                'course_id' => $course->id,
                'term_id' => $termId,
                'name' => $name,
                'join_code' => $this->codes->handle(),
                'join_code_enabled' => true,
            ]);

            // Also makes sure the instructor is a member of the institution.
            $this->enroll->handle($section, $instructor, EnrollmentRole::Instructor);

            return $section;
        });
    }
}
