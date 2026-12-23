<?php

namespace Database\Factories;

use App\Models\User;
use App\Modules\Courses\Models\Course;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Create inside Tenancy::run() so institution_id is filled.
 *
 * @extends Factory<Course>
 */
class CourseFactory extends Factory
{
    protected $model = Course::class;

    public function definition(): array
    {
        return [
            'code' => strtoupper(fake()->bothify('??###')),
            'title' => fake()->sentence(3),
            'owner_id' => User::factory(),
            'settings' => [],
        ];
    }
}
