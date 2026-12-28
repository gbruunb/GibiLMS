<?php

use App\Models\User;
use App\Modules\Assignments\Actions\ManageModules;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Courses\Models\Section;
use App\Modules\Integrations\Models\File;
use Tests\Support\Classroom;

function uploadedFile(Classroom $class, User $owner, string $name = 'slides.pdf'): File
{
    return $class->run(fn () => File::query()->create([
        'uploader_id' => $owner->id,
        'storage_key' => 'institutions/'.$class->institution->id.'/uploads/'.uniqid().'.pdf',
        'original_name' => $name,
        'mime' => 'application/pdf',
        'size' => 1234,
        'status' => 'ready',
    ]));
}

function unit(Classroom $class, string $title): CourseModule
{
    return $class->run(fn () => app(ManageModules::class)->handle($class->course, $title));
}

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function materialPayload(array $overrides = []): array
{
    return [
        'title' => 'Week 1 slides',
        'body' => 'Read **chapter 1** first.',
        'module_id' => null,
        'publish' => true,
        'file_ids' => [],
        'links' => [],
        ...$overrides,
    ];
}

test('a teacher publishes a material in a unit and students see it with its files and links', function () {
    $class = Classroom::make();
    $week = unit($class, 'Week 1');
    $file = uploadedFile($class, $class->instructor);

    $this->actingAs($class->instructor)
        ->post($class->url("courses/{$class->course->id}/materials"), materialPayload([
            'module_id' => $week->id,
            'file_ids' => [$file->id],
            'links' => [['url' => 'https://docs.python.org', 'title' => 'Python docs']],
        ]))
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $material = $class->run(fn () => Material::query()->sole());
    expect($material->module_id)->toBe($week->id)->and($material->published_at)->not->toBeNull();

    $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}"))
        ->assertInertia(fn ($p) => $p
            ->where('materials.0.title', 'Week 1 slides')
            ->where('materials.0.moduleId', $week->id)
            ->where('materials.0.attachments', 2)
            ->where('modules.0.title', 'Week 1'));

    $this->get($class->url("materials/{$material->id}"))
        ->assertInertia(fn ($p) => $p
            ->component('materials/show')
            ->where('material.unit', 'Week 1')
            ->where('material.html', fn ($html) => str_contains($html, '<strong>chapter 1</strong>'))
            ->where('material.attachments.0.title', 'slides.pdf')
            ->where('material.attachments.1.title', 'Python docs')
            ->where('can.manage', false));

    $this->get($class->url("files/{$file->id}"))->assertRedirect();
});

test('a draft material stays with the teaching staff', function () {
    $class = Classroom::make();
    $file = uploadedFile($class, $class->instructor);
    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['publish' => false, 'file_ids' => [$file->id]]));
    $material = $class->run(fn () => Material::query()->sole());

    $this->get($class->url("materials/{$material->id}"))->assertOk();
    $this->get($class->url("courses/{$class->course->id}"))->assertInertia(fn ($p) => $p->where('materials.0.published', false));

    $this->actingAs($class->student)->get($class->url("materials/{$material->id}"))->assertNotFound();
    $this->get($class->url("files/{$file->id}"))->assertNotFound();
    $this->get($class->url("sections/{$class->section->id}"))->assertInertia(fn ($p) => $p->where('materials', []));
    $this->get($class->url("courses/{$class->course->id}"))->assertInertia(fn ($p) => $p->where('materials', []));

    // Publishing later makes it visible.
    $this->actingAs($class->instructor)->put($class->url("materials/{$material->id}"), materialPayload(['publish' => true, 'file_ids' => [$file->id]]));
    $this->actingAs($class->student)->get($class->url("materials/{$material->id}"))->assertOk();
});

test('students cannot create, edit, move or delete materials', function () {
    $class = Classroom::make();
    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload());
    $material = $class->run(fn () => Material::query()->sole());

    $this->actingAs($class->student);
    $this->get($class->url("courses/{$class->course->id}/materials/create"))->assertForbidden();
    $this->post($class->url("courses/{$class->course->id}/materials"), materialPayload())->assertForbidden();
    $this->get($class->url("materials/{$material->id}/edit"))->assertForbidden();
    $this->put($class->url("materials/{$material->id}"), materialPayload(['title' => 'Hacked']))->assertForbidden();
    $this->post($class->url("materials/{$material->id}/move"), ['direction' => 'up'])->assertForbidden();
    $this->delete($class->url("materials/{$material->id}"))->assertForbidden();

    expect($class->run(fn () => Material::query()->value('title')))->toBe('Week 1 slides');
});

test('someone else\'s upload cannot be attached to a material or an assignment by its id', function () {
    $class = Classroom::make();
    $studentFile = uploadedFile($class, $class->student, 'my-answer.pdf');

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['file_ids' => [$studentFile->id]]));
    $material = $class->run(fn () => Material::query()->sole());
    expect($class->run(fn () => $material->attachments()->count()))->toBe(0);

    $this->put($class->url("assignments/{$class->assignment->id}"), [
        'title' => $class->assignment->title,
        'material_file_ids' => [$studentFile->id],
        'targets' => [],
    ]);
    expect($class->run(fn () => $class->assignment->attachments()->count()))->toBe(0);
});

test('materials keep their order within a unit and move with the unit when it is deleted', function () {
    $class = Classroom::make();
    $week = unit($class, 'Week 1');
    $this->actingAs($class->instructor);

    foreach (['A', 'B', 'C'] as $title) {
        $this->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['title' => $title, 'module_id' => $week->id]));
    }
    $titles = fn () => $class->run(fn () => Material::query()->orderBy('position')->orderBy('id')->pluck('title')->all());
    expect($titles())->toBe(['A', 'B', 'C']);

    $c = $class->run(fn () => Material::query()->where('title', 'C')->sole());
    $this->post($class->url("materials/{$c->id}/move"), ['direction' => 'up']);
    expect($titles())->toBe(['A', 'C', 'B']);

    $a = $class->run(fn () => Material::query()->where('title', 'A')->sole());
    $this->post($class->url("materials/{$a->id}/move"), ['direction' => 'up']);
    expect($titles())->toBe(['A', 'C', 'B']);

    $this->delete($class->url("courses/{$class->course->id}/modules/{$week->id}"));
    expect($class->run(fn () => Material::query()->whereNull('module_id')->count()))->toBe(3);
});

test('a unit from another course is refused and links must be web addresses', function () {
    $class = Classroom::make();
    $other = Classroom::make();
    $foreign = unit($other, 'Elsewhere');

    $this->actingAs($class->instructor)
        ->post($class->url("courses/{$class->course->id}/materials"), materialPayload([
            'title' => '',
            'module_id' => $foreign->id,
            'links' => [['url' => 'javascript:alert(1)', 'title' => '']],
        ]))
        ->assertSessionHasErrors(['title', 'module_id', 'links.0.url']);
});

test('search finds published materials and their files, and opens the material page', function () {
    $class = Classroom::make();
    $this->actingAs($class->instructor);
    $shown = uploadedFile($class, $class->instructor, 'recursion-slides.pdf');
    $hidden = uploadedFile($class, $class->instructor, 'recursion-answers.pdf');
    $this->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['title' => 'Recursion notes', 'file_ids' => [$shown->id]]));
    $this->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['title' => 'Recursion draft', 'publish' => false, 'file_ids' => [$hidden->id]]));
    $published = $class->run(fn () => Material::query()->where('title', 'Recursion notes')->sole());

    $this->actingAs($class->student)->get('/search?q=Recursion')
        ->assertInertia(fn ($p) => $p->loadDeferredProps(fn ($r) => $r
            ->has('results.materials', 1)
            ->where('results.materials.0.title', 'Recursion notes')
            ->where('results.materials.0.url', fn ($url) => str_ends_with($url, "/materials/{$published->id}"))
            ->has('results.files', 1)
            ->where('results.files.0.title', 'recursion-slides.pdf')));
});

test('a draft is published with one press and can go back to draft', function () {
    $class = Classroom::make();
    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['publish' => false]));
    $material = $class->run(fn () => Material::query()->sole());

    $this->actingAs($class->student)->post($class->url("materials/{$material->id}/publish"))->assertForbidden();
    $this->get($class->url("materials/{$material->id}"))->assertNotFound();

    $this->actingAs($class->instructor)->post($class->url("materials/{$material->id}/publish"))->assertRedirect();
    $this->actingAs($class->student)->get($class->url("materials/{$material->id}"))->assertOk();

    $this->post($class->url("materials/{$material->id}/unpublish"))->assertForbidden();
    $this->actingAs($class->instructor)->post($class->url("materials/{$material->id}/unpublish"))->assertRedirect();
    $this->actingAs($class->student)->get($class->url("materials/{$material->id}"))->assertNotFound();
});

test('a material for chosen sections stays out of the other sections, and only they are notified', function () {
    $class = Classroom::make();
    $other = $class->run(fn () => Section::factory()->create(['course_id' => $class->course->id, 'name' => 'Sec 2']));
    $classmate = User::factory()->create();
    Classroom::member($class->institution, $classmate);
    $class->run(fn () => Classroom::enroll($other, $classmate, EnrollmentRole::Student));

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['section_ids' => [$class->section->id]]));
    $material = $class->run(fn () => Material::query()->sole());

    $this->actingAs($class->student)->get($class->url("materials/{$material->id}"))->assertOk();
    $this->actingAs($classmate)->get($class->url("materials/{$material->id}"))->assertNotFound();
    $this->get($class->url("sections/{$other->id}"))->assertInertia(fn ($p) => $p->where('materials', []));
    $this->get($class->url("courses/{$class->course->id}"))->assertInertia(fn ($p) => $p->where('materials', []));
    $this->get('/search?q=Week')->assertInertia(fn ($p) => $p->loadDeferredProps(fn ($r) => $r->has('results.materials', 0)));

    $kinds = fn (User $u) => $class->run(fn () => $u->notifications()->pluck('data')->map(fn ($d) => $d['kind'])->all());
    expect($kinds($class->student))->toBe(['material_new'])
        ->and($kinds($classmate))->toBe([])
        ->and($kinds($class->instructor))->toBe([]);
});

test('students are notified once, when a draft is published, not on every edit', function () {
    $class = Classroom::make();
    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['publish' => false]));
    $material = $class->run(fn () => Material::query()->sole());
    $count = fn () => $class->run(fn () => $class->student->notifications()->count());

    expect($count())->toBe(0);
    $this->post($class->url("materials/{$material->id}/publish"));
    expect($count())->toBe(1);
    $this->put($class->url("materials/{$material->id}"), materialPayload(['title' => 'Renamed']));
    expect($count())->toBe(1);
});

test('a section from another course is refused', function () {
    $class = Classroom::make();
    $elsewhere = Classroom::make();

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/materials"), materialPayload(['section_ids' => [$elsewhere->section->id]]))
        ->assertSessionHasErrors('section_ids.0');
});
