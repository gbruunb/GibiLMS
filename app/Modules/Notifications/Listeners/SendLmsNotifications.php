<?php

namespace App\Modules\Notifications\Listeners;

use App\Models\User;
use App\Modules\Assignments\Events\AssignmentPublished;
use App\Modules\Assignments\Events\MaterialPublished;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Events\AnnouncementPosted;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Grading\Events\GradesReleased;
use App\Modules\Notifications\Notifications\LmsNotification;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Events\SubmissionStateChanged;
use App\Support\ThaiTime;
use Illuminate\Support\Facades\Notification;

/**
 * Turns domain events into notifications (backend-design section 8). Runs
 * after commit; the notifications themselves are queued (MAIL-1).
 */
final class SendLmsNotifications
{
    public function published(AssignmentPublished $event): void
    {
        $as = $event->assignmentSection;
        $this->notify($this->students($as->section_id), $this->make($as, 'assignment_new'));
    }

    public function stateChanged(SubmissionStateChanged $event): void
    {
        $submission = $event->submission;
        $kind = match ($event->transition) {
            Transition::ReturnForRevision, Transition::Reopen => 'assignment_returned',
            Transition::Submit, Transition::Resubmit => 'submitted',
            Transition::Excuse, Transition::Unexcuse => 'excused',
            default => null,
        };

        // A student's own submit is confirmed on screen with the receipt; only
        // staff-driven changes need a notification.
        if ($kind === null || ($kind === 'submitted' && $event->actorId === $submission->user_id)) {
            return;
        }

        $this->notify([$submission->user], $this->make($submission->assignmentSection, $kind, $submission->effectiveDueAt()?->toIso8601String()));
    }

    public function released(GradesReleased $event): void
    {
        $users = User::query()->whereIn('id', $event->userIds)->get()->all();
        $this->notify($users, $this->make($event->assignmentSection, 'grades_released'));
    }

    public function announced(AnnouncementPosted $event): void
    {
        $post = $event->announcement;
        $section = $post->section()->with('course', 'institution')->firstOrFail();

        $this->notify(array_values(array_filter($this->students($section->id), fn (User $u) => $u->id !== $post->author_id)), new LmsNotification(
            kind: 'announcement',
            title: mb_strimwidth($post->body, 0, 80, '...'),
            course: $section->course->code.' '.$section->course->title,
            institution: $section->institution->name,
            url: route('sections.show', ['institution' => $section->institution->slug, 'section' => $section->id, 'tab' => 'announcement']),
            sectionId: $section->id,
        ));
    }

    /** Each section it is meant for hears about it, in-app (no email template). */
    public function materialPublished(MaterialPublished $event): void
    {
        $material = $event->material;
        $course = $material->course()->with('institution')->firstOrFail();

        foreach ($material->targetSectionIds() as $sectionId) {
            $this->notify(array_values(array_filter($this->students($sectionId), fn (User $u) => $u->id !== $material->author_id)), new LmsNotification(
                kind: 'material_new',
                title: $material->title,
                course: $course->code.' '.$course->title,
                institution: $course->institution->name,
                url: route('materials.show', ['institution' => $course->institution->slug, 'material' => $material->id]),
                sectionId: $sectionId,
            ));
        }
    }

    public function make(AssignmentSection $as, string $kind, ?string $dueAt = null): LmsNotification
    {
        $section = $as->section()->with('course', 'institution')->firstOrFail();
        $due = $dueAt ?? $as->due_at?->toIso8601String();

        return new LmsNotification(
            kind: $kind,
            title: $as->assignment->title,
            course: $section->course->code.' '.$section->course->title,
            institution: $section->institution->name,
            url: route('assignments.show', ['institution' => $section->institution->slug, 'assignmentSection' => $as->id]),
            sectionId: $section->id,
            dueAt: $due,
            emailVariables: $due ? ['due_at' => ThaiTime::forEmail($due)] : [],
        );
    }

    /**
     * @return array<int, User>
     */
    private function students(int $sectionId): array
    {
        return Enrollment::query()->with('user')->where('section_id', $sectionId)->where('role', 'student')->where('status', 'active')
            ->get()->map(fn (Enrollment $e) => $e->user)->values()->all();
    }

    /**
     * @param  array<int, User>  $users
     */
    private function notify(array $users, LmsNotification $notification): void
    {
        if ($users !== []) {
            Notification::send($users, $notification);
        }
    }
}
