<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\AcceptInvitation;
use App\Modules\Courses\Models\Invitation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class InvitationController extends Controller
{
    public function show(Request $request, string $token, AcceptInvitation $accept): Response
    {
        return $this->page($request, $accept->find($token), route('invite.accept', ['token' => $token]));
    }

    /** The same invitation opened from the bell, by id (InvitationNotification). */
    public function showMine(Request $request, int $invitation, AcceptInvitation $accept): Response
    {
        $found = $accept->findForUser($request->user(), $invitation) ?? abort(404);

        return $this->page($request, $found, route('invitations.accept', ['invitation' => $found->id]));
    }

    public function acceptMine(Request $request, int $invitation, AcceptInvitation $accept): RedirectResponse
    {
        $found = $accept->findForUser($request->user(), $invitation) ?? abort(404);

        return $this->accepted($accept->accept($request->user(), $found));
    }

    private function page(Request $request, ?Invitation $invitation, string $acceptUrl): Response
    {
        return Inertia::render('invite/show', [
            'acceptUrl' => $acceptUrl,
            'invitation' => $invitation ? [
                'email' => $invitation->email,
                'role' => $invitation->role,
                'institution' => $invitation->institution->name,
                'course' => $invitation->section ? $invitation->section->course->code.' '.$invitation->section->course->title : null,
                'section' => $invitation->section?->name,
                'usable' => $invitation->isUsable(),
                // P5: the invite may have gone to another address than the signed-in one.
                'emailMatches' => strcasecmp($invitation->email, (string) $request->user()?->email) === 0,
            ] : null,
        ]);
    }

    public function accept(Request $request, string $token, AcceptInvitation $accept): RedirectResponse
    {
        return $this->accepted($accept->handle($request->user(), $token));
    }

    private function accepted(Invitation $invitation): RedirectResponse
    {
        $slug = $invitation->institution->slug;

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Invitation accepted.')]);

        return $invitation->section
            ? redirect()->route('sections.show', ['institution' => $slug, 'section' => $invitation->section_id])
            : redirect()->route('admin.members', ['institution' => $slug]);
    }
}
