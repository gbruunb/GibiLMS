<?php

namespace Tests\Support;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Section;
use App\Modules\Institutions\Enums\InstitutionRole;
use App\Modules\Institutions\Models\Institution;
use App\Modules\Institutions\Models\InstitutionMember;
use App\Modules\Submissions\Models\Submission;
use App\Support\Tenancy\Tenancy;

/**
 * A ready-made class: one institution, course, section, instructor, TA,
 * student and one published assignment with the student's submission.
 */
final class Classroom
{
    public function __construct(
        public Institution $institution,
        public Course $course,
        public Section $section,
        public User $instructor,
        public User $ta,
        public User $student,
        public User $admin,
        public Assignment $assignment,
        public AssignmentSection $assignmentSection,
        public Submission $submission,
    ) {}

    public static function make(?string $slug = null): self
    {
        $institution = Institution::factory()->create($slug ? ['slug' => $slug] : []);

        return Tenancy::run($institution, function () use ($institution) {
            $instructor = User::factory()->create();
            $ta = User::factory()->create();
            $student = User::factory()->create();
            $admin = User::factory()->create();

            foreach ([$instructor, $ta, $student] as $user) {
                self::member($institution, $user);
            }
            self::member($institution, $admin, InstitutionRole::Admin);

            $course = Course::factory()->create(['owner_id' => $instructor->id]);
            $section = Section::factory()->create(['course_id' => $course->id]);

            self::enroll($section, $instructor, EnrollmentRole::Instructor);
            self::enroll($section, $ta, EnrollmentRole::Ta);
            self::enroll($section, $student, EnrollmentRole::Student);

            $assignment = Assignment::factory()->create(['course_id' => $course->id]);
            $assignmentSection = AssignmentSection::factory()->create([
                'assignment_id' => $assignment->id,
                'section_id' => $section->id,
            ]);
            $submission = Submission::factory()->create([
                'assignment_section_id' => $assignmentSection->id,
                'user_id' => $student->id,
            ]);

            return new self($institution, $course, $section, $instructor, $ta, $student, $admin, $assignment, $assignmentSection, $submission);
        });
    }

    public static function member(Institution $institution, User $user, InstitutionRole $role = InstitutionRole::Member): void
    {
        Tenancy::run($institution, fn () => InstitutionMember::query()->create([
            'user_id' => $user->id,
            'role' => $role,
            'status' => 'active',
        ]));
    }

    /**
     * @param  list<string>  $permissions
     */
    public static function enroll(Section $section, User $user, EnrollmentRole $role, array $permissions = []): Enrollment
    {
        return Tenancy::run($section->institution_id, fn () => Enrollment::query()->create([
            'section_id' => $section->id,
            'user_id' => $user->id,
            'role' => $role,
            'status' => 'active',
            'permissions' => $permissions,
        ]));
    }

    /**
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public function run(callable $callback): mixed
    {
        return Tenancy::run($this->institution, $callback);
    }

    public function url(string $path): string
    {
        return '/u/'.$this->institution->slug.'/'.ltrim($path, '/');
    }
}
