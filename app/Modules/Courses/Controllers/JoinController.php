<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\JoinSectionByCode;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * CLS-1: join by code, QR or link. Joining by code happens in a dialog on My work;
 * `/join` only opens that dialog, so old links and bookmarks keep working.
 */
final class JoinController extends Controller
{
    public function show(Request $request): RedirectResponse
    {
        return redirect()->route('my-work', ['join' => $request->string('code')->toString() ?: '1']);
    }

    public function link(string $code, JoinSectionByCode $join): Response
    {
        $section = $join->find($code);

        return Inertia::render('join/confirm', [
            'code' => strtoupper($code),
            'section' => $section ? [
                'name' => $section->name,
                'course' => $section->course->code.' '.$section->course->title,
                'institution' => $section->institution->name,
            ] : null,
        ]);
    }

    public function store(Request $request, JoinSectionByCode $join): RedirectResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:20']]);
        $section = $join->handle($request->user(), $data['code']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('You joined :course.', ['course' => $section->course->title])]);

        return redirect()->route('sections.show', ['institution' => $section->institution->slug, 'section' => $section->id]);
    }
}
