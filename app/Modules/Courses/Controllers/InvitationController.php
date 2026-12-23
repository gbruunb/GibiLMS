<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\AcceptInvitation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class InvitationController extends Controller
{
    public function show(Request $request, string $token, AcceptInvitation $accept): Response
    {
        $invitation = $accept->find($token);

        return Inertia::render('invite/show', [
            'token' => $token,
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
        $invitation = $accept->handle($request->user(), $token);
        $slug = $invitation->institution->slug;

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Invitation accepted.')]);

        return $invitation->section
            ? redirect()->route('sections.show', ['institution' => $slug, 'section' => $invitation->section_id])
            : redirect()->route('admin.members', ['institution' => $slug]);
    }
}
