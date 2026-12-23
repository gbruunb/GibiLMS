<?php

namespace Database\Factories;

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Section;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AssignmentSection>
 */
class AssignmentSectionFactory extends Factory
{
    protected $model = AssignmentSection::class;

    public function definition(): array
    {
        return [
            'assignment_id' => Assignment::factory(),
            'section_id' => Section::factory(),
            'publish_at' => now()->subDay(),
            'due_at' => now()->addDays(7),
            'status' => PublishStatus::Published,
        ];
    }
}
