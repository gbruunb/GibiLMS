<?php

namespace App\Modules\Notifications\Actions;

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Notifications\Listeners\SendLmsNotifications;
use App\Modules\Notifications\Notifications\LmsNotification;
use App\Modules\Submissions\Models\Submission;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/**
 * NTF-2: about 24 hours before the due date, remind only the students who
 * have not submitted. Runs every 15 minutes; each reminder is sent once.
 */
final class SendDueReminders
{
    public function __construct(private SendLmsNotifications $notifications) {}

    public function handle(): int
    {
        $due = Tenancy::acrossInstitutions(fn () => AssignmentSection::query()
            ->where('status', PublishStatus::Published->value)
            ->whereBetween('due_at', [now()->addHours(23), now()->addHours(24)])
            ->get());
        $sent = 0;

        foreach ($due as $as) {
            $sent += Tenancy::run($as->institution_id, function () use ($as) {
                $done = Submission::query()->where('assignment_section_id', $as->id)->whereNotIn('state', ['not_submitted', 'returned'])->pluck('user_id');
                $already = DB::table('notifications')
                    ->where('type', LmsNotification::class)
                    ->where('data->kind', 'assignment_due')
                    ->where('data->url', route('assignments.show', ['institution' => $as->institution->slug, 'assignmentSection' => $as->id]))
                    ->pluck('notifiable_id');

                $students = Enrollment::query()->with('user')->where('section_id', $as->section_id)->where('role', 'student')->where('status', 'active')
                    ->whereNotIn('user_id', $done->merge($already))
                    ->get()->map(fn (Enrollment $e) => $e->user)->values();

                if ($students->isNotEmpty()) {
                    Notification::send($students, $this->notifications->make($as, 'assignment_due'));
                }

                return $students->count();
            });
        }

        return $sent;
    }
}
