<?php

namespace App\Modules\Grading\Actions;

use App\Modules\Assignments\Models\Assignment;
use App\Modules\Grading\Models\Rubric;
use Illuminate\Support\Facades\DB;

/**
 * Replaces the rubric's criteria. Scores already given stay with their version.
 */
final class SaveRubric
{
    /**
     * @param  list<array{id?: int|null, title: string, description?: string|null, points: string|float}>  $criteria
     */
    public function handle(Assignment $assignment, array $criteria): Rubric
    {
        return DB::transaction(function () use ($assignment, $criteria) {
            $rubric = Rubric::query()->firstOrCreate(['assignment_id' => $assignment->id]);
            $keep = [];

            foreach ($criteria as $position => $data) {
                $criterion = isset($data['id']) ? $rubric->criteria()->find($data['id']) : null;
                $criterion ??= $rubric->criteria()->make();
                $criterion->fill([
                    'title' => $data['title'],
                    'description' => $data['description'] ?? null,
                    'points' => $data['points'],
                    'levels' => [],
                    'position' => $position,
                ])->save();
                $keep[] = $criterion->id;
            }

            // Criteria already used for scores cannot be deleted (FK), so only unused ones go.
            $rubric->criteria()->whereNotIn('id', $keep)->whereDoesntHave('scores')->delete();

            // With a rubric, the work is worth what its criteria add up to, so
            // a full rubric score always fits (UAT-CNT-07).
            if ($rubric->criteria()->exists()) {
                $assignment->update(['max_points' => $rubric->criteria()->sum('points')]);
            }

            return $rubric;
        });
    }
}
