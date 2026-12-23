<?php

namespace Database\Factories;

use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Section;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Section>
 */
class SectionFactory extends Factory
{
    protected $model = Section::class;

    public function definition(): array
    {
        return [
            'course_id' => Course::factory(),
            'name' => 'Section '.fake()->numberBetween(1, 9),
            'join_code' => Str::upper(Str::random(8)),
            'join_code_enabled' => true,
        ];
    }
}
