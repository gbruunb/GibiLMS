<?php

namespace App\Modules\Assignments\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Actions\SaveMaterial;
use App\Modules\Assignments\Events\MaterialPublished;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Integrations\Models\Attachment;
use App\Modules\Submissions\Data\SubmissionPresenter;
use App\Support\Markdown;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Course materials: notes, slides and links to read, grouped in units.
 */
final class MaterialController extends Controller
{
    public function create(Request $request, Course $course): Response
    {
        $this->authorize('manage', $course);
        $moduleId = $request->integer('module') ?: null;

        return Inertia::render('materials/edit', $this->editorProps($course, null, $moduleId));
    }

    public function store(Request $request, Course $course, SaveMaterial $save): RedirectResponse
    {
        $this->authorize('manage', $course);
        $material = $save->handle($course, $this->validated($request, $course), $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => $material->isPublished() ? __('Material published.') : __('Material saved as a draft.')]);

        return redirect()->route('materials.show', ['material' => $material->id]);
    }

    public function show(Request $request, Material $material): Response
    {
        $this->authorize('view', $material);
        $course = $material->course;

        return Inertia::render('materials/show', [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title],
            'material' => [
                'id' => $material->id,
                'title' => $material->title,
                'html' => $material->body ? Markdown::toHtml($material->body) : null,
                'unit' => $material->module?->title,
                'published' => $material->isPublished(),
                'publishedAt' => $material->published_at?->toIso8601String(),
                'updatedAt' => $material->updated_at->toIso8601String(),
                'author' => $material->author->name ?? null,
                // Names of the chosen sections; null means every section.
                'sections' => $material->section_ids === null ? null : $course->sections()->whereIn('id', $material->section_ids)->orderBy('name')->pluck('name')->values(),
                'attachments' => SubmissionPresenter::attachments($this->listed($material)),
            ],
            'can' => ['manage' => $request->user()->can('manage', $material)],
        ]);
    }

    public function edit(Material $material): Response
    {
        $this->authorize('manage', $material);

        return Inertia::render('materials/edit', $this->editorProps($material->course, $material, $material->module_id));
    }

    public function update(Request $request, Material $material, SaveMaterial $save): RedirectResponse
    {
        $this->authorize('manage', $material);
        $save->handle($material->course, $this->validated($request, $material->course), $request->user(), $material);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Material saved.')]);

        return redirect()->route('materials.show', ['material' => $material->id]);
    }

    /** One press from the material page or the course page, without opening the form. */
    public function publish(Material $material): RedirectResponse
    {
        $this->authorize('manage', $material);
        if (! $material->isPublished()) {
            $material->update(['published_at' => now()]);
            MaterialPublished::dispatch($material);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Material published.')]);

        return back();
    }

    public function unpublish(Material $material): RedirectResponse
    {
        $this->authorize('manage', $material);
        $material->update(['published_at' => null]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Moved back to draft.')]);

        return back();
    }

    public function move(Request $request, Material $material, SaveMaterial $save): RedirectResponse
    {
        $this->authorize('manage', $material);
        $data = $request->validate(['direction' => ['required', 'in:up,down']]);
        $save->move($material, $data['direction'] === 'up' ? -1 : 1);

        return back();
    }

    public function destroy(Material $material): RedirectResponse
    {
        $this->authorize('manage', $material);
        $courseId = $material->course_id;
        $material->attachments()->delete();
        $material->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Material deleted.')]);

        return redirect()->route('courses.show', ['course' => $courseId]);
    }

    /**
     * @return array{title: string, body?: string|null, module_id?: int|null, publish: bool, section_ids: list<int>|null, file_ids?: list<int>, links?: list<array{url: string, title?: string|null}>}
     */
    private function validated(Request $request, Course $course): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['nullable', 'string', 'max:20000'],
            'module_id' => ['nullable', 'integer', Rule::in($course->modules()->pluck('id')->all())],
            'publish' => ['required', 'boolean'],
            // Empty: every section. Otherwise only these.
            'section_ids' => ['nullable', 'array'],
            'section_ids.*' => ['integer', Rule::in($course->sections()->pluck('id')->all())],
            'file_ids' => ['array'],
            'file_ids.*' => ['integer'],
            'links' => ['array', 'max:20'],
            'links.*.url' => ['required', 'url:http,https', 'max:2000'],
            'links.*.title' => ['nullable', 'string', 'max:255'],
        ]);

        return [
            'title' => $data['title'],
            'body' => $data['body'] ?? null,
            'module_id' => isset($data['module_id']) ? (int) $data['module_id'] : null,
            'publish' => (bool) $data['publish'],
            'section_ids' => empty($data['section_ids']) ? null : array_values(array_map('intval', $data['section_ids'])),
            'file_ids' => array_values(array_map('intval', $data['file_ids'] ?? [])),
            'links' => array_values($data['links'] ?? []),
        ];
    }

    /**
     * The attachment list: files and links added as attachments, without the
     * images and files already shown inside the text.
     *
     * @return Collection<int, Attachment>
     */
    private function listed(Material $material): Collection
    {
        preg_match_all('#/files/(\d+)#', (string) $material->body, $m);
        $inBody = array_map('intval', $m[1]);

        return $material->attachments()->with('file')->get()
            ->reject(fn (Attachment $a) => $a->kind === 'file' && in_array($a->file_id, $inBody, true))
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    private function editorProps(Course $course, ?Material $material, ?int $moduleId): array
    {
        $listed = $material ? $this->listed($material) : collect();

        return [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title],
            'modules' => $course->modules()->get()->map(fn (CourseModule $m) => ['id' => $m->id, 'title' => $m->title])->values(),
            'sections' => $course->sections()->orderBy('name')->get(['id', 'name'])->map(fn ($s) => ['id' => $s->id, 'name' => $s->name])->values(),
            'material' => $material ? [
                'id' => $material->id,
                'title' => $material->title,
                'body' => $material->body ?? '',
                'published' => $material->isPublished(),
                'sectionIds' => $material->section_ids,
                'files' => $listed->where('kind', 'file')->filter(fn (Attachment $a) => $a->file !== null)
                    ->map(fn (Attachment $a) => ['id' => $a->file?->id, 'name' => $a->file?->original_name, 'size' => $a->file?->size])->values(),
                'links' => $listed->where('kind', 'link')->map(fn (Attachment $a) => ['url' => (string) $a->url, 'title' => (string) $a->title])->values(),
            ] : null,
            'moduleId' => $moduleId,
        ];
    }
}
