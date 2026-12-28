<?php

namespace App\Modules\Institutions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\CreateInvitation;
use App\Modules\Courses\Actions\RevokeInvitation;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Institutions\Models\InstitutionMember;
use App\Support\Audit\AuditLogger;
use App\Support\Tenancy\Tenancy;
use App\Support\Tenancy\TenantDB;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * University admin screens: users and audit log (spec screen table).
 */
final class InstitutionAdminController extends Controller
{
    public function members(Request $request): Response
    {
        $institution = Tenancy::current()->get();
        $this->authorize('administer', $institution);

        $search = $request->string('q')->trim()->toString();

        return Inertia::render('admin/members', [
            'search' => $search,
            'members' => InstitutionMember::query()
                ->with('user')
                ->when($search !== '', fn ($q) => $q->whereHas('user', fn ($u) => $u
                    ->where('email', 'ilike', "%{$search}%")
                    ->orWhere('first_name', 'ilike', "%{$search}%")
                    ->orWhere('last_name', 'ilike', "%{$search}%")))
                ->orderByDesc('role')
                ->limit(200)
                ->get()
                ->map(fn (InstitutionMember $m) => [
                    'id' => $m->id,
                    'name' => $m->user->name,
                    'email' => $m->user->email,
                    'role' => $m->role->value,
                    'studentCode' => $m->student_code,
                    'status' => $m->status,
                ])->values(),
            'invitations' => Invitation::query()
                ->where('role', 'institution_admin')
                ->whereNull('accepted_at')
                ->where('expires_at', '>', now())
                ->latest()
                ->get()
                ->map(fn (Invitation $i) => ['id' => $i->id, 'email' => $i->email])->values(),
        ]);
    }

    public function revokeInvitation(Invitation $invitation, RevokeInvitation $revoke): RedirectResponse
    {
        $this->authorize('administer', Tenancy::current()->get());
        abort_unless($invitation->role === 'institution_admin', 404);
        $revoke->handle($invitation);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Invitation cancelled. Its link no longer works.')]);

        return back();
    }

    public function inviteAdmin(Request $request, CreateInvitation $invite): RedirectResponse
    {
        $this->authorize('administer', Tenancy::current()->get());
        $data = $request->validate(['email' => ['required', 'email', 'max:255']]);

        $invite->handle($data['email'], 'institution_admin', invitedBy: $request->user()->id);
        app(AuditLogger::class)->record('admin_invited', null, ['email' => $data['email']]);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Invitation sent to :email.', ['email' => $data['email']])]);

        return back();
    }

    public function audit(): Response
    {
        $this->authorize('administer', Tenancy::current()->get());

        return Inertia::render('admin/audit', [
            'entries' => TenantDB::table('audit_logs')
                ->leftJoin('users', 'users.id', '=', 'audit_logs.actor_id')
                ->orderByDesc('audit_logs.id')
                ->limit(200)
                ->get(['audit_logs.id', 'audit_logs.action', 'audit_logs.subject_type', 'audit_logs.subject_id', 'audit_logs.meta', 'audit_logs.created_at', 'users.first_name', 'users.last_name'])
                ->map(fn ($e) => [
                    'id' => $e->id,
                    'action' => $e->action,
                    'detail' => $this->detail($e->action, json_decode((string) $e->meta, true) ?: []),
                    'actor' => trim(($e->first_name ?? '').' '.($e->last_name ?? '')) ?: null,
                    'at' => $e->created_at,
                ])->values(),
        ]);
    }

    /**
     * One readable line per entry, in the viewer's language.
     *
     * @param  array<string, mixed>  $meta
     */
    private function detail(string $action, array $meta): ?string
    {
        $text = fn (string $key): string => (string) ($meta[$key] ?? '');

        return match ($action) {
            'grades_released' => (string) __(':assignment, :section: :count students', ['assignment' => $text('assignment'), 'section' => $text('section'), 'count' => $text('count')]),
            'ta_permissions_changed' => (string) __(':name in :section', ['name' => $text('name'), 'section' => $text('section')]),
            'member_removed' => (string) __(':name from :section', ['name' => $text('name'), 'section' => $text('section')]),
            'role_granted' => trim($text('name').' '.$text('section')),
            'admin_invited' => $text('email'),
            'invitation_revoked' => trim($text('email').' '.$text('section')),
            'google_linked' => $text('google_email') ?: null,
            default => null,
        };
    }
}
