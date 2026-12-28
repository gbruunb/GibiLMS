<?php

namespace App\Modules\Quizzes\Queries;

use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use Illuminate\Support\Collection;

/**
 * Submissions whose latest attempt still has a written essay nobody has
 * marked (QUIZ-6). A blank essay is worth 0 without waiting for anyone.
 */
final class UnmarkedEssaysQuery
{
    /**
     * @param  Collection<int, int>  $submissionIds
     * @return list<int>
     */
    public function among(Collection $submissionIds): array
    {
        // Ordered by number, so the last one per submission is the latest.
        $latest = QuizAttempt::query()
            ->whereIn('submission_id', $submissionIds)
            ->whereNotNull('submitted_at')
            ->orderBy('number')
            ->pluck('id', 'submission_id');

        $waiting = QuizAnswer::query()
            ->whereIn('attempt_id', $latest->values())
            ->where('needs_review', true)
            ->whereRaw("coalesce(trim(answer #>> '{}'), '') <> ''")
            // A question deleted since then no longer counts.
            ->whereHas('question', fn ($q) => $q->whereExists(fn ($c) => $c->from('quiz_questions as c')
                ->whereColumn('c.question_key', 'quiz_questions.question_key')
                ->whereNull('c.superseded_at')))
            ->pluck('attempt_id')
            ->all();

        return array_values($latest->filter(fn ($attemptId) => in_array($attemptId, $waiting, true))->keys()->map(fn ($id) => (int) $id)->all());
    }
}
