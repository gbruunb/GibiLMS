<?php

namespace App\Modules\Grading\Actions;

use App\Models\User;
use App\Modules\Grading\Models\Grade;
use App\Modules\Grading\Models\RubricCriterion;
use App\Modules\Grading\Models\RubricScore;
use App\Modules\Submissions\Models\Submission;
use BcMath\Number;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Scores the submitted version against the rubric; the sum becomes the draft grade.
 */
final class SaveRubricScores
{
    public function __construct(private RecordDraftGrade $draft) {}

    /**
     * @param  array<int, array{points: string|float, comment?: string|null}>  $scores  Keyed by criterion id.
     */
    public function handle(Submission $submission, array $scores, User $grader): Grade
    {
        $version = $submission->currentVersion ?? throw ValidationException::withMessages(['rubric' => __('There is no submitted version to grade yet.')]);
        $criteria = RubricCriterion::query()
            ->whereHas('rubric', fn ($q) => $q->where('assignment_id', $submission->assignmentSection->assignment_id))
            ->get()
            ->keyBy('id');

        return DB::transaction(function () use ($scores, $criteria, $version, $submission, $grader) {
            $total = new Number('0');

            foreach ($scores as $criterionId => $score) {
                $criterion = $criteria->get((int) $criterionId) ?? throw ValidationException::withMessages(['rubric' => __('Unknown rubric criterion.')]);
                $points = (string) $score['points'];

                if (! is_numeric($points)) {
                    throw ValidationException::withMessages(["scores.{$criterionId}" => __('Enter a number.')]);
                }

                if ((float) $points < 0 || (float) $points > (float) $criterion->points) {
                    throw ValidationException::withMessages(["scores.{$criterionId}" => __('Points must be between 0 and :max.', ['max' => $criterion->points])]);
                }

                RubricScore::query()->updateOrCreate(
                    ['version_id' => $version->id, 'criterion_id' => $criterion->id],
                    ['points' => $points, 'comment' => $score['comment'] ?? null, 'grader_id' => $grader->id],
                );

                $total = $total + new Number($points);
            }

            return $this->draft->handle($submission, $total->round(2)->value, $grader, 'rubric');
        });
    }
}
