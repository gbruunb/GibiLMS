<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Models\Course;
use Illuminate\Support\Facades\DB;

/**
 * Creates a course with its first section; the creator teaches it.
 */
final class CreateCourse
{
    public function __construct(private CreateSection $createSection) {}

    public function handle(User $actor, string $code, string $title, string $sectionName): Course
    {
        return DB::transaction(function () use ($actor, $code, $title, $sectionName) {
            $course = Course::query()->create([
                'code' => $code,
                'title' => $title,
                'owner_id' => $actor->id,
                'settings' => [],
            ]);

            $this->createSection->handle($course, $sectionName, $actor);

            return $course;
        });
    }
}
