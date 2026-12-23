<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Actions\JoinSectionByCode;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * CLS-1: join by code, QR or link. Accounts without an institution only see this page.
 */
final class JoinController extends Controller
{
    public function show(Request $request): Response
    {
        return Inertia::render('join/index', ['code' => $request->string('code')->toString() ?: null]);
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
