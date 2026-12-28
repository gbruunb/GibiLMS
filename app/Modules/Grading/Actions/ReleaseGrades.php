<?php

namespace App\Modules\Grading\Actions;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Grading\Events\GradesReleased;
use App\Modules\Grading\Models\Grade;
use App\Modules\Grading\Models\GradeRevision;
use App\Modules\Grading\Support\RubricBreakdown;
use App\Modules\Quizzes\Queries\UnmarkedEssaysQuery;
use App\Modules\Submissions\Actions\MarkSubmissionGraded;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Models\Submission;
use App\Support\Audit\AuditLogger;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Releases draft grades to students. preview() shows how many will change
 * before the instructor confirms (GRD-4); handle() only touches the ids the
 * preview listed, so the result matches what was shown.
 */
final class ReleaseGrades
{
    public function __construct(
        private MarkSubmissionGraded $markGraded,
        private AuditLogger $audit,
        private UnmarkedEssaysQuery $essays,
    ) {}

    /**
     * @return array{release: list<int>, skipped: list<array{id: int, name: string, reason: string}>}
     */
    public function preview(AssignmentSection $as): array
    {
        $release = [];
        $skipped = [];

        $candidates = $this->candidates($as);
        $unmarked = $this->essays->among($candidates->pluck('id'));

        foreach ($candidates as $submission) {
            $grade = $submission->grade;
            $reason = match (true) {
                $submission->state === SubmissionState::Excused => (string) __('Excused'),
                ! in_array($submission->state, [SubmissionState::Submitted, SubmissionState::Graded], true) => (string) __('Not submitted'),
                $grade?->draft_points === null => (string) __('No grade yet'),
                // Work handed in again and given the same score still has to be released.
                $submission->state === SubmissionState::Graded && $grade->released_at !== null && $grade->released_points === $grade->draft_points => null,
                in_array($submission->id, $unmarked, true) && ! $this->totalTypedByHand($grade) => (string) __('Essay not graded yet'),
                default => 'release',
            };

            if ($reason === 'release') {
                $release[] = $submission->id;
            } elseif ($reason !== null) {
                $skipped[] = ['id' => $submission->id, 'name' => $submission->user->name, 'reason' => $reason];
            }
        }

        return ['release' => $release, 'skipped' => $skipped];
    }

    /**
     * @param  list<int>  $submissionIds  From preview().
     */
    public function handle(AssignmentSection $as, array $submissionIds, User $actor): int
    {
        $allowed = array_intersect($submissionIds, $this->preview($as)['release']);

        $userIds = DB::transaction(function () use ($as, $allowed, $actor) {
            $userIds = [];

            foreach (Submission::query()->with(['grade', 'currentVersion', 'assignmentSection'])->whereIn('id', $allowed)->where('assignment_section_id', $as->id)->get() as $submission) {
                /** @var Grade $grade */
                $grade = $submission->grade;
                $grade->update([
                    'released_points' => $grade->draft_points,
                    'released_at' => now(),
                    'released_rubric' => RubricBreakdown::snapshot($submission, $grade->draft_points),
                ]);

                GradeRevision::query()->create([
                    'grade_id' => $grade->id,
                    'draft_points' => $grade->draft_points,
                    'released_points' => $grade->draft_points,
                    'reason' => 'release',
                    'actor_id' => $actor->id,
                ]);

                $this->markGraded->handle($submission, $actor);
                $userIds[] = $submission->user_id;
            }

            return $userIds;
        });

        if ($userIds !== []) {
            GradesReleased::dispatch($as, $userIds);
            $this->audit->record('grades_released', $as, [
                'assignment' => $as->assignment->title,
                'section' => $as->section->name,
                'count' => count($userIds),
            ], $actor);
        }

        return count($userIds);
    }

    /** The grader set the whole quiz score themself, so no essay is left out of it. */
    private function totalTypedByHand(Grade $grade): bool
    {
        return GradeRevision::query()->where('grade_id', $grade->id)->where('reason', '!=', 'release')->latest('id')->value('reason') === 'draft';
    }

    /**
     * @return Collection<int, Submission>
     */
    private function candidates(AssignmentSection $as): Collection
    {
        return Submission::query()->with(['grade', 'user'])->where('assignment_section_id', $as->id)->get();
    }
}
