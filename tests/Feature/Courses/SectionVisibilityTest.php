<?php

use App\Models\User;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Section;
use App\Modules\Integrations\Models\Attachment;
use App\Modules\Integrations\Models\File;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\Classroom;

function courseFile(Classroom $class, User $owner): File
{
    return $class->run(fn () => File::query()->create([
        'uploader_id' => $owner->id, 'storage_key' => 'institutions/'.$class->institution->id.'/uploads/'.uniqid().'.pdf',
        'original_name' => 'answer-key.pdf', 'mime' => 'application/pdf', 'size' => 10, 'status' => 'ready',
    ]));
}

test('a co-teacher saving a material keeps the images another teacher put in the text', function () {
    $class = Classroom::make();
    $file = courseFile($class, $class->instructor);
    $payload = ['title' => 'Notes', 'body' => '![figure]('.$class->url("files/{$file->id}").')', 'module_id' => null, 'publish' => true, 'file_ids' => [], 'links' => []];
    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), $payload)->assertRedirect();
    $id = $class->run(fn () => $class->course->fresh()) ? $class->run(fn () => Material::query()->value('id')) : null;

    $colleague = User::factory()->create();
    Classroom::member($class->institution, $colleague);
    Classroom::enroll($class->section, $colleague, EnrollmentRole::Instructor);
    $this->actingAs($colleague)->put($class->url("materials/{$id}"), [...$payload, 'title' => 'Notes 2'])->assertSessionHasNoErrors();
    $this->actingAs($class->student)->get($class->url("files/{$file->id}"))->assertRedirect();

    // Taken out of the text, it is no longer shared.
    $this->actingAs($colleague)->put($class->url("materials/{$id}"), [...$payload, 'body' => 'No image']);
    $this->actingAs($class->student)->get($class->url("files/{$file->id}"))->assertNotFound();
});

test('files of a draft, or of work for another section, stay hidden from students', function () {
    $class = Classroom::make();
    $file = courseFile($class, $class->instructor);
    $class->run(fn () => Attachment::query()->create(['kind' => 'file', 'file_id' => $file->id, 'attachable_type' => $class->assignment->getMorphClass(), 'attachable_id' => $class->assignment->id, 'position' => 0]));
    $found = fn (User $user, int $count) => $this->actingAs($user)->get('/search?q=answer-key')
        ->assertInertia(fn (Assert $p) => $p->loadDeferredProps(fn (Assert $r) => $r->has('results.files', $count)));
    $download = fn (User $user) => $this->actingAs($user)->get($class->url("files/{$file->id}"));

    $found($class->student, 1);
    $download($class->student)->assertRedirect();

    $class->run(fn () => $class->assignmentSection->update(['status' => PublishStatus::Draft]));
    $found($class->student, 0);
    $download($class->student)->assertNotFound();
    $found($class->ta, 1);
    $download($class->ta)->assertRedirect();

    $class->run(function () use ($class) {
        $other = Section::factory()->create(['course_id' => $class->course->id]);
        AssignmentSection::factory()->create(['assignment_id' => $class->assignment->id, 'section_id' => $other->id]);
    });
    $found($class->student, 0);
    $download($class->student)->assertNotFound();
});

test('the course page lists only the student\'s own sections\' published work', function () {
    $class = Classroom::make();
    $other = $class->run(function () use ($class) {
        $other = Section::factory()->create(['course_id' => $class->course->id, 'name' => 'Other section']);
        AssignmentSection::factory()->create(['assignment_id' => $class->assignment->id, 'section_id' => $other->id]);

        return $other;
    });
    $publications = fn (User $user, int $count) => $this->actingAs($user)->get($class->url("courses/{$class->course->id}"))
        ->assertInertia(fn (Assert $p) => $p->has('assignments.0.publications', $count));

    $publications($class->student, 1);
    $publications($class->instructor, 2);

    $class->run(fn () => $class->assignmentSection->update(['status' => PublishStatus::Draft]));
    $this->actingAs($class->student)->get($class->url("courses/{$class->course->id}"))->assertInertia(fn (Assert $p) => $p->has('assignments', 0));
    expect($other->exists)->toBeTrue();
});

test('a busy discussion does not push announcements out, and older posts can be loaded', function () {
    $class = Classroom::make();
    $class->run(function () use ($class) {
        Announcement::query()->create(['section_id' => $class->section->id, 'author_id' => $class->instructor->id, 'kind' => 'announcement', 'body' => 'Exam room']);
        for ($i = 0; $i < 35; $i++) {
            Announcement::query()->create(['section_id' => $class->section->id, 'author_id' => $class->instructor->id, 'kind' => 'discussion', 'body' => "Post {$i}"]);
        }
    });
    $stream = fn (string $query) => $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}{$query}"));

    $stream('')->assertInertia(fn (Assert $p) => $p->loadDeferredProps(fn (Assert $r) => $r
        ->has('stream.items', 31)->where('stream.unread.announcement', 1)
        ->where('stream.more.discussion', true)->where('stream.more.announcement', false)));
    $stream('?posts=60')->assertInertia(fn (Assert $p) => $p->loadDeferredProps(fn (Assert $r) => $r
        ->has('stream.items', 36)->where('stream.more.discussion', false)));
});
