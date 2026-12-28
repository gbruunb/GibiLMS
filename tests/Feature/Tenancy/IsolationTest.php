<?php

use App\Models\User;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Integrations\Models\File;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Submissions\Models\SubmissionVersion;
use Illuminate\Routing\Route as RouteDefinition;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\Support\Classroom;

/*
|--------------------------------------------------------------------------
| Institution isolation for every /u/{institution} route (NFR, TEN-1)
|--------------------------------------------------------------------------
|
| Walks the route table, so a new endpoint is covered automatically. A route
| with a parameter that has no fixture below fails the test: add the fixture.
|
*/

/**
 * @return array<string, int|string>
 */
function fixturesFor(Classroom $class): array
{
    return $class->run(function () use ($class) {
        $module = CourseModule::query()->create(['course_id' => $class->course->id, 'title' => 'Week 1', 'position' => 0]);
        $file = File::query()->create(['uploader_id' => $class->student->id, 'storage_key' => 'institutions/'.$class->institution->id.'/x-'.uniqid(), 'original_name' => 'x.pdf', 'mime' => 'application/pdf', 'size' => 1, 'status' => 'ready']);
        $attempt = QuizAttempt::query()->create(['submission_id' => $class->submission->id, 'number' => 1, 'started_at' => now(), 'layout' => ['questions' => []]]);
        $question = QuizQuestion::query()->create(['assignment_id' => $class->assignment->id, 'question_key' => (string) Str::uuid(), 'type' => 'essay', 'prompt' => 'Q', 'points' => 1]);
        $answer = QuizAnswer::query()->create(['attempt_id' => $attempt->id, 'question_id' => $question->id, 'saved_at' => now()]);
        $announcement = Announcement::query()->create(['section_id' => $class->section->id, 'author_id' => $class->instructor->id, 'kind' => 'announcement', 'body' => 'Hello']);
        $reply = Comment::query()->create(['commentable_type' => $announcement->getMorphClass(), 'commentable_id' => $announcement->id, 'author_id' => $class->student->id, 'visibility' => 'public', 'body' => 'Hi']);
        $material = Material::query()->create(['course_id' => $class->course->id, 'title' => 'Notes', 'position' => 0, 'published_at' => now()]);
        $version = SubmissionVersion::query()->create(['submission_id' => $class->submission->id, 'number' => 1, 'submitted_at' => now(), 'receipt_code' => 'GL-'.strtoupper(uniqid())]);

        $invitation = Invitation::query()->create(['section_id' => $class->section->id, 'email' => 'x@example.com', 'role' => 'ta', 'token_hash' => hash('sha256', uniqid()), 'expires_at' => now()->addDay()]);

        return [
            'institution' => $class->institution->slug,
            'course' => $class->course->id,
            'section' => $class->section->id,
            'assignment' => $class->assignment->id,
            'assignmentSection' => $class->assignmentSection->id,
            'submission' => $class->submission->id,
            'version' => $version->id,
            'file' => $file->id,
            'module' => $module->id,
            'enrollment' => Enrollment::query()->where('section_id', $class->section->id)->value('id'),
            'attempt' => $attempt->id,
            'question' => $question->id,
            'answer' => $answer->id,
            'user' => $class->student->id,
            'announcement' => $announcement->id,
            'comment' => $reply->id,
            'material' => $material->id,
            'invitation' => $invitation->id,
        ];
    });
}

/**
 * @return list<RouteDefinition>
 */
function institutionRoutes(): array
{
    return array_values(array_filter(
        Route::getRoutes()->getRoutes(),
        fn (RouteDefinition $r) => str_starts_with($r->uri(), 'u/{institution}'),
    ));
}

test('there are institution routes to check', function () {
    expect(count(institutionRoutes()))->toBeGreaterThan(30);
});

test('a member of another institution gets 404 on every route', function () {
    $victim = Classroom::make();
    $attacker = Classroom::make();
    $victimIds = fixturesFor($victim);
    $attackerIds = fixturesFor($attacker);

    foreach (institutionRoutes() as $route) {
        $method = collect($route->methods())->first(fn ($m) => $m !== 'HEAD');

        foreach ($route->parameterNames() as $name) {
            expect($victimIds)->toHaveKey($name, message: "Route [{$route->uri()}] has parameter {{$name}} with no fixture in IsolationTest.");
        }

        // 1. The victim's slug: the attacker is not a member there.
        $url = '/'.preg_replace_callback('/\{(\w+)\??\}/', fn ($m) => (string) $victimIds[$m[1]], $route->uri());
        $this->actingAs($attacker->instructor)->call($method, $url)
            ->assertStatus(404);

        // 2. The attacker's own slug with the victim's record ids: the records are invisible.
        if (count($route->parameterNames()) > 1) {
            $url = '/'.preg_replace_callback('/\{(\w+)\??\}/', fn ($m) => (string) ($m[1] === 'institution' ? $attackerIds['institution'] : $victimIds[$m[1]]), $route->uri());
            $this->actingAs($attacker->instructor)->call($method, $url)
                ->assertStatus(404);
        }
    }
});

test('a student cannot open another student\'s submission or receipt', function () {
    $class = Classroom::make();
    $ids = fixturesFor($class);
    $other = User::factory()->create();
    Classroom::member($class->institution, $other);
    Classroom::enroll($class->section, $other, EnrollmentRole::Student);

    $this->actingAs($other)->get($class->url("receipts/{$ids['version']}"))->assertNotFound();
    $this->actingAs($other)->get($class->url("submissions/{$ids['submission']}/grade"))->assertNotFound();
    $this->actingAs($other)->get($class->url("files/{$ids['file']}"))->assertNotFound();
});
