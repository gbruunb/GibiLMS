<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Institutions\Actions\AddMember;
use App\Modules\Institutions\Enums\InstitutionRole;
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

    public function handle(User $user, string $token): Invitation
    {
        $invitation = $this->find($token);

        if ($invitation === null || ! $invitation->isUsable()) {
            throw ValidationException::withMessages([
                'token' => __('This invitation has expired or was already used. Ask for a new one.'),
            ]);
        }

        return Tenancy::run($invitation->institution_id, fn () => DB::transaction(function () use ($invitation, $user) {
            if ($invitation->role === 'institution_admin') {
                $this->addMember->handle($user, InstitutionRole::Admin);
            } else {
                $this->enroll->handle($invitation->section ?? throw new \LogicException('Section invitation without a section.'), $user, EnrollmentRole::from($invitation->role));
            }

            $invitation->update(['accepted_at' => now(), 'accepted_by' => $user->id]);

            return $invitation;
        }));
    }
}
