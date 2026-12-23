<?php

namespace App\Modules\Submissions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Integrations\Actions\EnsureDriveCopies;
use App\Modules\Submissions\Actions\SubmitAssignment;
use App\Modules\Submissions\Actions\WithdrawSubmission;
use App\Modules\Submissions\Data\SubmissionPresenter;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Models\SubmissionEvent;
use App\Modules\Submissions\Models\SubmissionVersion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Assignment detail for students: status, due date, submit button and who sees
 * the work first (spec screen table).
 */
final class AssignmentWorkController extends Controller
{
    public function show(Request $request, AssignmentSection $assignmentSection, SectionRoles $roles): Response|RedirectResponse
    {
        $this->authorize('view', $assignmentSection);
        $user = $request->user();

        if ($roles->isStaff($user, $assignmentSection->section_id)) {
            return redirect()->route('grading.index', ['assignmentSection' => $assignmentSection->id]);
        }

        $assignment = $assignmentSection->assignment;

        if ($assignment->type->value === 'quiz') {
            return redirect()->route('quizzes.overview', ['assignmentSection' => $assignmentSection->id]);
        }

        $submission = Submission::query()
            ->with(['currentVersion', 'grade'])
            ->where('assignment_section_id', $assignmentSection->id)
            ->where('user_id', $user->id)
            ->first();

        $state = $submission->state ?? SubmissionState::NotSubmitted;
        $copies = app(EnsureDriveCopies::class)->handle($assignmentSection, $user);
        $due = $submission?->effectiveDueAt() ?? $assignmentSection->due_at;

        return Inertia::render('assignments/show', [
            'assignment' => [
                'id' => $assignment->id,
                'title' => $assignment->title,
                'instructions' => $assignment->instructions,
                'maxPoints' => $assignment->max_points,
                'type' => $assignment->type->value,
                'materials' => SubmissionPresenter::attachments($assignment->attachments()->with('file')->get()),
            ],
            'publication' => [
                'id' => $assignmentSection->id,
                'section' => $assignmentSection->section->name,
                'course' => $assignmentSection->section->course->code.' '.$assignmentSection->section->course->title,
                'courseSectionId' => $assignmentSection->section_id,
                'dueAt' => $due?->toIso8601String(),
                'closesAt' => $assignmentSection->closes_at?->toIso8601String(),
                'closed' => $assignmentSection->isClosed(),
            ],
            'submission' => [
                'id' => $submission?->id,
                'state' => $state->value,
                'late' => $submission?->isLate() ?? false,
                'missing' => $submission ? $submission->isMissing() : ($due?->isPast() ?? false),
                'canWithdraw' => $state === SubmissionState::Submitted && ($due === null || $due->isFuture()),
                'canSubmit' => in_array($state, [SubmissionState::NotSubmitted, SubmissionState::Returned], true) && ! $assignmentSection->isClosed(),
                // GRD-2: only released points reach the student.
                'grade' => $submission?->grade?->released_at ? ['points' => $submission->grade->released_points, 'releasedAt' => $submission->grade->released_at->toIso8601String()] : null,
            ],
            // Personal Docs copies made from the instructor's templates (spec step 2).
            'driveCopies' => $copies,
            'driveConnected' => (bool) $user->googleAccount?->hasDrive(),
            'versions' => $submission ? $submission->versions()->with('attachments.file')->get()->map(fn (SubmissionVersion $v) => SubmissionPresenter::version($v))->values() : [],
            'timeline' => $submission ? $submission->events()->with('actor')->get()->map(fn (SubmissionEvent $e) => [
                'id' => $e->id,
                'toState' => $e->to_state->value,
                'actor' => $e->actor->name ?? __('System'),
                'at' => $e->created_at->toIso8601String(),
                'reason' => $e->reason,
            ])->values() : [],
            'privateComments' => $submission ? $submission->comments()->with('author')->get()->map(fn (Comment $c) => [
                'id' => $c->id,
                'author' => $c->author->name ?? __('Deleted user'),
                'body' => $c->body,
                'at' => $c->created_at->toIso8601String(),
                'visibility' => 'private',
            ])->values() : [],
            'publicComments' => Inertia::defer(fn () => Comment::query()
                ->with('author')
                ->where('commentable_type', $assignmentSection->getMorphClass())
                ->where('commentable_id', $assignmentSection->id)
                ->where('visibility', 'public')
                ->orderBy('id')
                ->get()
                ->map(fn (Comment $c) => ['id' => $c->id, 'author' => $c->author->name ?? __('Deleted user'), 'body' => $c->body, 'at' => $c->created_at->toIso8601String(), 'visibility' => 'public'])
                ->values()),
        ]);
    }

    public function submit(Request $request, AssignmentSection $assignmentSection, SubmitAssignment $submit): RedirectResponse
    {
        $this->authorize('submit', $assignmentSection);
        $data = $request->validate([
            'text' => ['nullable', 'string', 'max:50000'],
            'file_ids' => ['array', 'max:20'],
            'file_ids.*' => ['integer'],
            'links' => ['array', 'max:10'],
            'links.*.url' => ['required', 'url:http,https', 'max:2000'],
            'links.*.title' => ['nullable', 'string', 'max:255'],
            'confirm_empty' => ['boolean'],
        ]);

        $version = $submit->handle(
            $assignmentSection,
            $request->user(),
            $data['text'] ?? null,
            array_values(array_map('intval', $data['file_ids'] ?? [])),
            $data['links'] ?? [],
            (bool) ($data['confirm_empty'] ?? false),
        );

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Submitted. Reference :code', ['code' => $version->receipt_code])]);

        return redirect()->route('submissions.receipt', ['version' => $version->id]);
    }

    public function withdraw(Request $request, AssignmentSection $assignmentSection, WithdrawSubmission $withdraw): RedirectResponse
    {
        $submission = Submission::query()
            ->where('assignment_section_id', $assignmentSection->id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();
        $this->authorize('withdraw', $submission);

        $withdraw->handle($submission, $request->user());
        Inertia::flash('toast', ['type' => 'info', 'message' => __('Submission withdrawn. Your earlier version and receipt are kept.')]);

        return back();
    }

    public function receipt(SubmissionVersion $version): Response
    {
        $this->authorize('view', $version->submission);
        $as = $version->submission->assignmentSection;

        return Inertia::render('submissions/receipt', [
            'version' => SubmissionPresenter::version($version->load('attachments.file')),
            'assignment' => [
                'title' => $as->assignment->title,
                'course' => $as->section->course->code.' '.$as->section->course->title,
                'url' => route('assignments.show', ['assignmentSection' => $as->id]),
            ],
            'student' => $version->submission->user->name,
        ]);
    }
}
