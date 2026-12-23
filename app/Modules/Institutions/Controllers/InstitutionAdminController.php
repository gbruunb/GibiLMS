<?php

namespace App\Modules\Institutions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\CreateInvitation;
use App\Modules\Institutions\Models\InstitutionMember;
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
        ]);
    }

    public function inviteAdmin(Request $request, CreateInvitation $invite): RedirectResponse
    {
        $this->authorize('administer', Tenancy::current()->get());
        $data = $request->validate(['email' => ['required', 'email', 'max:255']]);

        $invite->handle($data['email'], 'institution_admin', invitedBy: $request->user()->id);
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
                    'subject' => $e->subject_type ? class_basename($e->subject_type).' #'.$e->subject_id : null,
                    'actor' => trim(($e->first_name ?? '').' '.($e->last_name ?? '')) ?: null,
                    'at' => $e->created_at,
                ])->values(),
        ]);
    }
}
