<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\CreateInvitation;
use App\Modules\Courses\Actions\ImportRosterCsv;
use App\Modules\Courses\Actions\RegenerateJoinCode;
use App\Modules\Courses\Actions\RemoveEnrollment;
use App\Modules\Courses\Actions\RevokeInvitation;
use App\Modules\Courses\Actions\SetJoinCodeEnabled;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Enums\TaPermission;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Courses\Models\Section;
use App\Modules\Institutions\Models\InstitutionMember;
use App\Support\Audit\AuditLogger;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Members and settings screen: code, QR, roster and notifications (spec screen table).
 */
final class SectionMemberController extends Controller
{
    public function index(Section $section): Response
    {
        $this->authorize('viewRoster', $section);
        $canManage = request()->user()->can('manageMembers', $section);
        $joinUrl = route('join.link', ['code' => $section->join_code]);

        $codes = InstitutionMember::query()->whereIn('user_id', $section->enrollments()->select('user_id'))->pluck('student_code', 'user_id');

        return Inertia::render('sections/members', [
            'section' => [
                'id' => $section->id,
                'name' => $section->name,
                'course' => ['id' => $section->course->id, 'code' => $section->course->code, 'title' => $section->course->title],
            ],
            'join' => $canManage ? [
                'code' => $section->join_code,
                'enabled' => $section->join_code_enabled,
                'url' => $joinUrl,
                'qr' => (new Writer(new ImageRenderer(new RendererStyle(200, 1), new SvgImageBackEnd)))->writeString($joinUrl),
            ] : null,
            'members' => $section->enrollments()->with('user')->where('status', 'active')->get()
                ->sortBy(fn (Enrollment $e) => [array_search($e->role, EnrollmentRole::cases(), true), $e->user->first_name])
                ->map(fn (Enrollment $e) => [
                    'id' => $e->id,
                    'name' => $e->user->name,
                    'email' => $e->user->email,
                    'studentCode' => $codes[$e->user_id] ?? null,
                    'role' => $e->role->value,
                    'permissions' => $e->permissions,
                ])->values(),
            'invitations' => $canManage ? Invitation::query()
                ->where('section_id', $section->id)
                ->whereNull('accepted_at')
                ->where('expires_at', '>', now())
                ->latest()
                ->get()
                ->map(fn (Invitation $i) => ['id' => $i->id, 'email' => $i->email, 'name' => $i->name, 'studentCode' => $i->student_code, 'role' => $i->role, 'expiresAt' => $i->expires_at->toIso8601String()])
                ->values() : [],
            'importResult' => session('importResult'),
            'can' => ['manage' => $canManage],
        ]);
    }

    public function invite(Request $request, Section $section, CreateInvitation $invite): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'role' => ['required', Rule::in(['instructor', 'ta', 'student'])],
        ]);

        $invite->handle($data['email'], $data['role'], $section, $request->user()->id);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Invitation sent to :email.', ['email' => $data['email']])]);

        return back();
    }

    public function revoke(Section $section, Invitation $invitation, RevokeInvitation $revoke): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        abort_unless($invitation->section_id === $section->id, 404);
        $revoke->handle($invitation);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Invitation cancelled. Its link no longer works.')]);

        return back();
    }

    public function import(Request $request, Section $section, ImportRosterCsv $import): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt', 'max:2048']]);

        $result = $import->handle($section, (string) $request->file('file')?->getContent(), $request->user());

        return back()->with('importResult', $result);
    }

    public function regenerate(Section $section, RegenerateJoinCode $regenerate): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        $regenerate->handle($section);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('New join code created. The old one no longer works.')]);

        return back();
    }

    public function toggle(Request $request, Section $section, SetJoinCodeEnabled $toggle): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        $toggle->handle($section, $request->boolean('enabled'));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Join code setting saved.')]);

        return back();
    }

    public function update(Request $request, Section $section, Enrollment $enrollment): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        abort_unless($enrollment->section_id === $section->id && $enrollment->role === EnrollmentRole::Ta, 404);

        $data = $request->validate([
            'permissions' => ['array'],
            'permissions.*' => [Rule::enum(TaPermission::class)],
        ]);

        $enrollment->update(['permissions' => array_values($data['permissions'] ?? [])]);
        app(AuditLogger::class)->record('ta_permissions_changed', $enrollment->user, [
            'name' => $enrollment->user->name,
            'section' => $section->name,
            'permissions' => $enrollment->permissions,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Permissions saved.')]);

        return back();
    }

    public function destroy(Request $request, Section $section, Enrollment $enrollment, RemoveEnrollment $remove): RedirectResponse
    {
        $this->authorize('manageMembers', $section);
        abort_unless($enrollment->section_id === $section->id, 404);
        abort_if($enrollment->user_id === $request->user()->id, 422, __('You cannot remove yourself.'));

        $remove->handle($enrollment);
        app(AuditLogger::class)->record('member_removed', $enrollment->user, [
            'name' => $enrollment->user->name,
            'section' => $section->name,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Removed from the section. Submitted work is kept.')]);

        return back();
    }
}
