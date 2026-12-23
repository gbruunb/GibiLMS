<?php

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/*
|--------------------------------------------------------------------------
| Guarantees the database enforces on its own
|--------------------------------------------------------------------------
|
| These rules hold even if application code has a bug, so they are tested
| directly against Postgres with raw inserts.
|
*/

/**
 * Run a statement that must fail inside a savepoint, so the test transaction
 * stays usable afterwards (Postgres aborts the whole transaction otherwise).
 */
function rejected(callable $statement): Closure
{
    return fn () => DB::transaction($statement);
}

function institution(string $slug): int
{
    return DB::table('institutions')->insertGetId([
        'name' => Str::upper($slug),
        'slug' => $slug,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
}

function course(int $institutionId, int $ownerId): int
{
    return DB::table('courses')->insertGetId([
        'institution_id' => $institutionId,
        'code' => 'CS101',
        'title' => 'Intro',
        'owner_id' => $ownerId,
    ]);
}

function section(int $institutionId, int $courseId): int
{
    return DB::table('sections')->insertGetId([
        'institution_id' => $institutionId,
        'course_id' => $courseId,
        'name' => 'Sec 1',
        'join_code' => Str::random(8),
    ]);
}

/**
 * @return array{institution: int, submission: int, student: User}
 */
function submissionFixture(): array
{
    $owner = User::factory()->create();
    $student = User::factory()->create();
    $institution = institution('uni-a');
    $course = course($institution, $owner->id);
    $section = section($institution, $course);

    $assignment = DB::table('assignments')->insertGetId([
        'institution_id' => $institution,
        'course_id' => $course,
        'type' => 'assignment',
        'title' => 'Essay',
    ]);

    $assignmentSection = DB::table('assignment_sections')->insertGetId([
        'institution_id' => $institution,
        'assignment_id' => $assignment,
        'section_id' => $section,
    ]);

    $submission = DB::table('submissions')->insertGetId([
        'institution_id' => $institution,
        'assignment_section_id' => $assignmentSection,
        'user_id' => $student->id,
    ]);

    return ['institution' => $institution, 'submission' => $submission, 'student' => $student];
}

test('rows cannot link data across institutions', function () {
    $owner = User::factory()->create();
    $courseOfA = course(institution('uni-a'), $owner->id);
    $institutionB = institution('uni-b');

    expect(rejected(fn () => section($institutionB, $courseOfA)))
        ->toThrow(QueryException::class, 'foreign key');
});

test('submission state must be one of the five states', function () {
    ['submission' => $submission] = submissionFixture();

    expect(rejected(fn () => DB::table('submissions')->where('id', $submission)->update(['state' => 'missing'])))
        ->toThrow(QueryException::class, 'submissions_state_check');
});

test('excused submissions remember the state they came from', function () {
    ['submission' => $submission] = submissionFixture();

    expect(rejected(fn () => DB::table('submissions')->where('id', $submission)->update(['state' => 'excused'])))
        ->toThrow(QueryException::class, 'submissions_excused_from_check');

    DB::table('submissions')->where('id', $submission)
        ->update(['state' => 'excused', 'excused_from_state' => 'not_submitted']);

    expect(DB::table('submissions')->find($submission)->excused_from_state)->toBe('not_submitted');
});

test('submission events cannot be edited or deleted', function () {
    ['institution' => $institution, 'submission' => $submission] = submissionFixture();

    $event = DB::table('submission_events')->insertGetId([
        'institution_id' => $institution,
        'submission_id' => $submission,
        'transition' => 'submit',
        'from_state' => 'not_submitted',
        'to_state' => 'submitted',
    ]);

    expect(rejected(fn () => DB::table('submission_events')->where('id', $event)->update(['reason' => 'changed'])))
        ->toThrow(QueryException::class, 'append-only');

    expect(rejected(fn () => DB::table('submission_events')->where('id', $event)->delete()))
        ->toThrow(QueryException::class, 'append-only');
});

test('deleting a user clears the actor on append-only rows instead of failing', function () {
    ['institution' => $institution, 'submission' => $submission] = submissionFixture();
    $teacher = User::factory()->create();

    $event = DB::table('submission_events')->insertGetId([
        'institution_id' => $institution,
        'submission_id' => $submission,
        'actor_id' => $teacher->id,
        'transition' => 'excuse',
        'from_state' => 'not_submitted',
        'to_state' => 'excused',
    ]);

    $teacher->delete();

    expect(DB::table('submission_events')->find($event)->actor_id)->toBeNull();
});

test('the purge flag allows deleting append-only rows', function () {
    ['institution' => $institution] = submissionFixture();

    DB::transaction(function () use ($institution) {
        DB::statement("SET LOCAL app.allow_purge = 'on'");
        DB::table('institutions')->where('id', $institution)->delete();
    });

    expect(DB::table('submissions')->count())->toBe(0);
});

test('a student has at most one quiz attempt in progress', function () {
    ['institution' => $institution, 'submission' => $submission] = submissionFixture();

    $attempt = fn (int $number) => DB::table('quiz_attempts')->insert([
        'institution_id' => $institution,
        'submission_id' => $submission,
        'number' => $number,
        'started_at' => now(),
    ]);

    $attempt(1);

    expect(rejected(fn () => $attempt(2)))->toThrow(QueryException::class, 'quiz_attempts_one_open');
});

test('released points and released time are set together', function () {
    ['institution' => $institution, 'submission' => $submission] = submissionFixture();

    expect(rejected(fn () => DB::table('grades')->insert([
        'institution_id' => $institution,
        'submission_id' => $submission,
        'released_points' => 8.5,
    ])))->toThrow(QueryException::class, 'grades_released_check');
});

test('student codes are unique within one institution only', function () {
    $a = institution('uni-a');
    $b = institution('uni-b');
    [$first, $second, $third] = User::factory()->count(3)->create();

    $member = fn (int $institution, User $user) => DB::table('institution_members')->insert([
        'institution_id' => $institution,
        'user_id' => $user->id,
        'student_code' => '6501',
    ]);

    $member($a, $first);
    $member($b, $second);

    expect(rejected(fn () => $member($a, $third)))
        ->toThrow(QueryException::class, 'institution_members_student_code_unique');
});
