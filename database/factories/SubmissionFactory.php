<?php

namespace Database\Factories;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Submissions\Models\Submission;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Always starts as not_submitted; move it with SubmissionStateMachine.
 *
 * @extends Factory<Submission>
 */
class SubmissionFactory extends Factory
{
    protected $model = Submission::class;

    public function definition(): array
    {
        return [
            'assignment_section_id' => AssignmentSection::factory(),
            'user_id' => User::factory(),
        ];
    }
}
