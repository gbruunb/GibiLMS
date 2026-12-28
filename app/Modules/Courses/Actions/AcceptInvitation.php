<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Institutions\Actions\AddMember;
use App\Modules\Institutions\Enums\InstitutionRole;
use App\Modules\Institutions\Models\InstitutionMember;
use App\Support\Audit\AuditLogger;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class AcceptInvitation
{
    public function __construct(private EnrollUser $enroll, private AddMember $addMember) {}

    public function find(string $token): ?Invitation
    {
        return Tenancy::acrossInstitutions(fn () => Invitation::query()
            ->with(['section.course', 'institution'])
            ->where('token_hash', hash('sha256', $token))
            ->first());
    }

    /** An invitation opened from the bell: only its own address may open it. */
    public function findForUser(User $user, int $id): ?Invitation
    {
        return Tenancy::acrossInstitutions(fn () => Invitation::query()
            ->with(['section.course', 'institution'])
            ->whereKey($id)
            ->where('email', strtolower($user->email))
            ->first());
    }

    public function handle(User $user, string $token): Invitation
    {
        return $this->accept($user, $this->find($token));
    }

    public function accept(User $user, ?Invitation $invitation): Invitation
    {
        if ($invitation === null || ! $invitation->isUsable()) {
            throw $this->unusable();
        }

        // The link can be forwarded; the role was given to one address only.
        if (strcasecmp($invitation->email, $user->email) !== 0) {
            throw ValidationException::withMessages([
                'token' => __('This invitation is for :email. Sign in with that account to accept it.', ['email' => $invitation->email]),
            ]);
        }

        return Tenancy::run($invitation->institution_id, fn () => DB::transaction(function () use ($invitation, $user) {
            // Read again under a lock: it may have been accepted or revoked just now.
            $invitation = Invitation::query()->with(['section.course', 'institution'])->lockForUpdate()->findOrFail($invitation->id);

            if (! $invitation->isUsable()) {
                throw $this->unusable();
            }

            if ($invitation->role === 'institution_admin') {
                $this->addMember->handle($user, InstitutionRole::Admin);
            } else {
                $this->enroll->handle($invitation->section ?? throw new \LogicException('Section invitation without a section.'), $user, EnrollmentRole::from($invitation->role), $this->freeStudentCode($invitation, $user));
            }

            $invitation->update(['accepted_at' => now(), 'accepted_by' => $user->id]);
            app(AuditLogger::class)->record('role_granted', $user, [
                'name' => $user->name,
                'role' => $invitation->role,
                'section' => $invitation->section?->name,
            ], $user);

            return $invitation;
        }));
    }

    /** The code from the roster file, unless someone else took it meanwhile. */
    private function freeStudentCode(Invitation $invitation, User $user): ?string
    {
        $code = $invitation->student_code;

        return $code !== null && InstitutionMember::query()->where('student_code', $code)->where('user_id', '!=', $user->id)->exists() ? null : $code;
    }

    private function unusable(): ValidationException
    {
        return ValidationException::withMessages([
            'token' => __('This invitation has expired or was already used. Ask for a new one.'),
        ]);
    }
}
