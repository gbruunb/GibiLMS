<?php

namespace Database\Factories;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Section;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Enrollment>
 */
class EnrollmentFactory extends Factory
{
    protected $model = Enrollment::class;

    public function definition(): array
    {
        return [
            'section_id' => Section::factory(),
            'user_id' => User::factory(),
            'role' => EnrollmentRole::Student,
            'status' => 'active',
            'permissions' => [],
        ];
    }
}
