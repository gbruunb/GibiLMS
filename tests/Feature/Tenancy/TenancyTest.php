<?php

use App\Modules\Courses\Models\Course;
use App\Support\Tenancy\MissingInstitutionContext;
use App\Support\Tenancy\Tenancy;
use App\Support\Tenancy\TenantDB;
use Tests\Support\Classroom;

test('tenant models refuse to query without an institution', function () {
    Classroom::make();

    expect(fn () => Course::query()->count())->toThrow(MissingInstitutionContext::class);
});

test('queries only see the current institution', function () {
    $a = Classroom::make();
    $b = Classroom::make();

    expect($a->run(fn () => Course::query()->pluck('id')->all()))->toBe([$a->course->id])
        ->and($b->run(fn () => Course::query()->pluck('id')->all()))->toBe([$b->course->id]);
});

test('a record of another institution is not found', function () {
    $a = Classroom::make();
    $b = Classroom::make();

    expect($a->run(fn () => Course::query()->find($b->course->id)))->toBeNull();
});

test('new rows get the current institution and cannot claim another one', function () {
    $a = Classroom::make();
    $b = Classroom::make();

    $course = $a->run(fn () => Course::query()->create(['code' => 'X1', 'title' => 'X', 'owner_id' => $a->instructor->id]));
    expect($course->institution_id)->toBe($a->institution->id);

    // institution_id is not fillable, so a request cannot even pass it in...
    $ignored = $a->run(fn () => Course::query()->create([
        'institution_id' => $b->institution->id, 'code' => 'X2', 'title' => 'X', 'owner_id' => $a->instructor->id,
    ]));
    expect($ignored->institution_id)->toBe($a->institution->id);

    // ...and code that forces it is stopped by the creating guard.
    expect(fn () => $a->run(fn () => Course::query()->forceCreate([
        'institution_id' => $b->institution->id, 'code' => 'X3', 'title' => 'X', 'owner_id' => $a->instructor->id,
    ])))->toThrow(MissingInstitutionContext::class);
});

test('crossing institutions is explicit', function () {
    Classroom::make();
    Classroom::make();

    expect(Tenancy::acrossInstitutions(fn () => Course::query()->count()))->toBe(2);
});

test('TenantDB always filters by institution', function () {
    $a = Classroom::make();
    Classroom::make();

    expect(fn () => TenantDB::table('courses')->count())->toThrow(MissingInstitutionContext::class);
    expect($a->run(fn () => TenantDB::table('courses')->count()))->toBe(1);
    expect(TenantDB::forMemberships($a->student, 'courses')->count())->toBe(1);
});
