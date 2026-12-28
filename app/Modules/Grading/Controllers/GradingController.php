<?php

namespace App\Modules\Grading\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Actions\PostComment;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Queries\ClassCommentsQuery;
use App\Modules\Grading\Actions\RecordDraftGrade;
use App\Modules\Grading\Actions\ReleaseGrades;
use App\Modules\Grading\Actions\SaveRubricScores;
use App\Modules\Grading\Models\RubricCriterion;
use App\Modules\Grading\Models\RubricScore;
use App\Modules\Institutions\Models\InstitutionMember;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Submissions\Actions\EnsureSubmission;
use App\Modules\Submissions\Actions\ExcuseSubmission;
use App\Modules\Submissions\Actions\ReturnForRevision;
use App\Modules\Submissions\Actions\UnexcuseSubmission;
use App\Modules\Submissions\Data\SubmissionPresenter;
use App\Modules\Submissions\Exceptions\UnexcuseRequiresDecision;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Models\SubmissionEvent;
use App\Modules\Submissions\Models\SubmissionVersion;
use App\Support\Inertia\Deferred;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Grading: the list per assignment and the one-page grader (GRD-1 to GRD-4).
 */
final class GradingController extends Controller
{
    public function index(AssignmentSection $assignmentSection, ReleaseGrades $release, EnsureSubmission $ensure): Response
    {
        $this->authorize('grade', $assignmentSection);
        $as = $assignmentSection;

        // Every student gets a row, so the grader can step through the whole class.
        $students = Enrollment::query()->with('user')->where('section_id', $as->section_id)->where('role', 'student')->where('status', 'active')->get();
        foreach ($students as $enrollment) {
            $ensure->handle($as, $enrollment->user);
        }

        // For the search box: find a student by name, email or student code.
        $codes = InstitutionMember::query()->whereIn('user_id', $students->pluck('user_id'))->pluck('student_code', 'user_id');

        $rows = Submission::query()->with(['user', 'grade', 'currentVersion', 'assignmentSection'])
            ->where('assignment_section_id', $as->id)
            ->whereIn('user_id', $students->pluck('user_id'))
            ->get()
            ->sortBy(fn (Submission $s) => $s->user->first_name)
            ->map(fn (Submission $s) => [
                'id' => $s->id,
                'name' => $s->user->name,
                'email' => $s->user->email,
                'studentCode' => $codes[$s->user_id] ?? null,
                'state' => $s->state->value,
                'late' => $s->isLate(),
                'missing' => $s->isMissing(),
                'submittedAt' => $s->currentVersion?->submitted_at->toIso8601String(),
                'draft' => $s->grade?->draft_points,
                'released' => $s->grade?->released_points,
            ])->values();

        return Inertia::render('grading/index', [
            'publication' => self::publication($as),
            'rows' => $rows,
            'releasePreview' => fn () => $release->preview($as),
            'publicComments' => Deferred::prop(fn () => app(ClassCommentsQuery::class)->for($as, request()->user())),
            'can' => [
                'release' => request()->user()->can('release', $as),
                'manage' => request()->user()->can('manage', $as->assignment),
            ],
        ]);
    }

    public function show(Submission $submission): Response
    {
        $this->authorize('grade', $submission);
        $as = $submission->assignmentSection;
        $version = $submission->currentVersion;

        $order = Submission::query()->join('users', 'users.id', '=', 'submissions.user_id')
            ->where('assignment_section_id', $as->id)
            ->orderBy('users.first_name')->orderBy('users.last_name')
            ->pluck('submissions.id')->map(fn ($id) => (int) $id)->values()->all();
        $position = array_search($submission->id, $order, true);
        $index = is_int($position) ? $position : null;

        $criteria = RubricCriterion::query()->whereHas('rubric', fn ($q) => $q->where('assignment_id', $as->assignment_id))->orderBy('position')->get();
        $scores = $version ? RubricScore::query()->where('version_id', $version->id)->get()->keyBy('criterion_id') : collect();

        return Inertia::render('grading/show', [
            'publication' => self::publication($as),
            'submission' => [
                'id' => $submission->id,
                'student' => $submission->user->name,
                'email' => $submission->user->email,
                'state' => $submission->state->value,
                'late' => $submission->isLate(),
                'missing' => $submission->isMissing(),
                'dueAt' => $submission->effectiveDueAt()?->toIso8601String(),
                'hasOverride' => $submission->due_override_at !== null,
                'excusedFrom' => $submission->excused_from_state?->value,
                'draft' => $submission->grade?->draft_points,
                'released' => $submission->grade?->released_points,
                'releasedAt' => $submission->grade?->released_at?->toIso8601String(),
            ],
            'versions' => $submission->versions()->with('attachments.file')->get()->map(fn (SubmissionVersion $v) => SubmissionPresenter::version($v))->values(),
            'rubric' => $criteria->map(fn (RubricCriterion $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'description' => $c->description,
                'points' => $c->points,
                'score' => $scores->get($c->id)?->points,
                'comment' => $scores->get($c->id)?->comment,
            ])->values(),
            'timeline' => $submission->events()->with('actor')->get()->map(fn (SubmissionEvent $e) => [
                'id' => $e->id, 'toState' => $e->to_state->value, 'actor' => $e->actor->name ?? __('System'), 'at' => $e->created_at->toIso8601String(), 'reason' => $e->reason,
            ])->values(),
            'comments' => $submission->comments()->with('author')->get()->map(fn (Comment $c) => [
                'id' => $c->id, 'author' => $c->author->name ?? __('Deleted user'), 'body' => $c->body, 'at' => $c->created_at->toIso8601String(), 'visibility' => 'private',
            ])->values(),
            'nav' => [
                'position' => $index === null ? null : $index + 1,
                'total' => count($order),
                'previous' => $index !== null && $index > 0 ? $order[$index - 1] : null,
                'next' => $index !== null && $index < count($order) - 1 ? $order[$index + 1] : null,
            ],
            // Quizzes: each attempt opens the answer-by-answer view.
            'quizAttempts' => $as->assignment->type->value === 'quiz'
                ? QuizAttempt::query()->where('submission_id', $submission->id)->orderByDesc('number')->get()
                    ->map(fn (QuizAttempt $a) => ['id' => $a->id, 'number' => $a->number, 'submittedAt' => $a->submitted_at?->toIso8601String(), 'autoPoints' => $a->auto_points])->values()
                : null,
            'can' => [
                'release' => request()->user()->can('release', $as),
                'excuse' => request()->user()->can('excuse', $as),
            ],
        ]);
    }

    public function draft(Request $request, Submission $submission, RecordDraftGrade $draft): RedirectResponse
    {
        $this->authorize('grade', $submission);
        $data = $request->validate(['points' => ['nullable', 'numeric']]);
        $draft->handle($submission, isset($data['points']) ? (string) $data['points'] : null, $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Draft score saved. Students see it after you release grades.')]);

        return back();
    }

    public function rubric(Request $request, Submission $submission, SaveRubricScores $save): RedirectResponse
    {
        $this->authorize('grade', $submission);
        $data = $request->validate([
            'scores' => ['required', 'array'],
            'scores.*.points' => ['required', 'numeric'],
            'scores.*.comment' => ['nullable', 'string', 'max:2000'],
        ]);
        $save->handle($submission, $data['scores'], $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Rubric scores saved as the draft score.')]);

        return back();
    }

    public function return(Request $request, Submission $submission, ReturnForRevision $return): RedirectResponse
    {
        $this->authorize('grade', $submission);
        $data = $request->validate(['due_at' => ['required', 'date', 'after:now'], 'reason' => ['nullable', 'string', 'max:1000']]);
        $return->handle($submission, $request->user(), CarbonImmutable::parse($data['due_at']), $data['reason'] ?? null);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Returned for revision.')]);

        return back();
    }

    public function excuse(Request $request, Submission $submission, ExcuseSubmission $excuse): RedirectResponse
    {
        $this->authorize('excuse', $submission->assignmentSection);
        $data = $request->validate(['reason' => ['required', 'string', 'max:1000']]);
        $excuse->handle($submission, $request->user(), $data['reason']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Excused. The student was notified.')]);

        return back();
    }

    public function unexcuse(Request $request, Submission $submission, UnexcuseSubmission $unexcuse): RedirectResponse
    {
        $this->authorize('excuse', $submission->assignmentSection);
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
            'due_at' => ['nullable', 'date', 'after:now'],
            'confirm_missing' => ['boolean'],
        ]);

        try {
            $unexcuse->handle($submission, $request->user(), $data['reason'], isset($data['due_at']) ? CarbonImmutable::parse($data['due_at']) : null, (bool) ($data['confirm_missing'] ?? false));
        } catch (UnexcuseRequiresDecision $e) {
            throw ValidationException::withMessages(['decision' => $e->getMessage()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Excuse removed. The student was notified.')]);

        return back();
    }

    public function comment(Request $request, Submission $submission, PostComment $post): RedirectResponse
    {
        $this->authorize('view', $submission);
        $data = $request->validate(['body' => ['required', 'string', 'max:5000']]);
        $post->handle($submission, $request->user(), 'private', $data['body']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Comment sent privately.')]);

        return back();
    }

    public function release(Request $request, AssignmentSection $assignmentSection, ReleaseGrades $release): RedirectResponse
    {
        $this->authorize('release', $assignmentSection);
        $data = $request->validate(['submission_ids' => ['required', 'array'], 'submission_ids.*' => ['integer']]);
        $count = $release->handle($assignmentSection, array_values(array_map('intval', $data['submission_ids'])), $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => trans_choice(':count grade released.|:count grades released.', $count, ['count' => $count])]);

        return back();
    }

    /**
     * @return array<string, mixed>
     */
    private static function publication(AssignmentSection $as): array
    {
        return [
            'id' => $as->id,
            'title' => $as->assignment->title,
            'assignmentId' => $as->assignment_id,
            'maxPoints' => $as->assignment->max_points,
            'section' => $as->section->name,
            'sectionId' => $as->section_id,
            'course' => $as->section->course->code.' '.$as->section->course->title,
            'courseId' => $as->section->course_id,
            'dueAt' => $as->due_at?->toIso8601String(),
        ];
    }
}
