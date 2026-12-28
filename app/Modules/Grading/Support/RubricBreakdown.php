<?php

namespace App\Modules\Grading\Support;

use App\Modules\Grading\Models\RubricCriterion;
use App\Modules\Grading\Models\RubricScore;
use App\Modules\Submissions\Models\Submission;

/**
 * The rubric scores behind a grade, copied when the grade is released so the
 * student sees what was released, not later draft edits (GRD-2). Only kept
 * when the scores add up to the grade: a total typed by hand overrides the
 * rubric, and a breakdown that does not match it would confuse.
 */
final class RubricBreakdown
{
    /**
     * @return list<array{title: string, description: string|null, max: string, points: string, level: string|null, comment: string|null}>|null
     */
    public static function snapshot(Submission $submission, ?string $points): ?array
    {
        $version = $submission->currentVersion;

        if ($version === null || $points === null) {
            return null;
        }

        $criteria = RubricCriterion::query()
            ->whereHas('rubric', fn ($q) => $q->where('assignment_id', $submission->assignmentSection->assignment_id))
            ->orderBy('position')
            ->get();
        $scores = RubricScore::query()->where('version_id', $version->id)->get()->keyBy('criterion_id');

        return self::build(array_values($criteria->all()), $scores->all(), $points);
    }

    /**
     * The breakdown from criteria and scores already loaded, so it can be
     * checked without a database.
     *
     * @param  list<RubricCriterion>  $criteria  In rubric order.
     * @param  array<int, RubricScore>  $scores  Keyed by criterion id.
     * @return list<array{title: string, description: string|null, max: string, points: string, level: string|null, comment: string|null}>|null
     */
    public static function build(array $criteria, array $scores, string $points): ?array
    {
        if ($criteria === [] || $scores === []) {
            return null;
        }

        $rows = [];
        $sum = 0.0;

        foreach ($criteria as $criterion) {
            $score = $scores[$criterion->id] ?? null;
            $sum += (float) ($score->points ?? 0);
            $level = $score === null ? null : collect($criterion->levels)->first(fn (array $l) => (float) $l['points'] === (float) $score->points);

            $rows[] = [
                'title' => $criterion->title,
                'description' => $criterion->description,
                'max' => (string) $criterion->points,
                'points' => $score === null ? '0' : (string) $score->points,
                'level' => $level['label'] ?? null,
                'comment' => $score?->comment,
            ];
        }

        return abs($sum - (float) $points) < 0.005 ? $rows : null;
    }
}
