<?php

namespace Database\Factories;

use App\Modules\Assignments\Enums\AssignmentType;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Models\Course;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Assignment>
 */
class AssignmentFactory extends Factory
{
    protected $model = Assignment::class;

    public function definition(): array
    {
        return [
            'course_id' => Course::factory(),
            'type' => AssignmentType::Assignment,
            'title' => fake()->sentence(4),
            'instructions' => fake()->paragraph(),
            'max_points' => '20.00',
        ];
    }
}
