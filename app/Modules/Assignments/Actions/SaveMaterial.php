<?php

namespace App\Modules\Assignments\Actions;

use App\Models\User;
use App\Modules\Assignments\Events\MaterialPublished;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Actions\AttachPostFiles;
use App\Modules\Courses\Models\Course;
use App\Modules\Integrations\Models\File;
use Illuminate\Support\Facades\DB;

/**
 * Creates or updates a material with its files and links. A new material, or
 * one moved to another unit, goes to the end of that unit.
 */
final class SaveMaterial
{
    public function __construct(private AttachPostFiles $postFiles) {}

    /**
     * @param  array{title: string, body?: string|null, module_id?: int|null, publish: bool, section_ids?: list<int>|null, file_ids?: list<int>, links?: list<array{url: string, title?: string|null}>}  $data
     */
    public function handle(Course $course, array $data, User $user, ?Material $material = null): Material
    {
        return DB::transaction(function () use ($course, $data, $user, $material) {
            $moduleId = $data['module_id'] ?? null;
            $movesUnit = $material === null || $material->module_id !== $moduleId;

            $material ??= new Material(['course_id' => $course->id, 'author_id' => $user->id]);
            $wasPublished = $material->isPublished();
            $material->fill([
                'title' => trim($data['title']),
                'body' => isset($data['body']) && trim($data['body']) !== '' ? $data['body'] : null,
                'module_id' => $moduleId,
                // Keep the first publish time; a draft has none.
                'published_at' => $data['publish'] ? ($material->published_at ?? now()) : null,
                // Null: every section of the course.
                'section_ids' => empty($data['section_ids']) ? null : array_values(array_unique(array_map('intval', $data['section_ids']))),
            ]);

            if ($movesUnit) {
                $material->position = (int) Material::query()
                    ->where('course_id', $course->id)
                    ->where('module_id', $moduleId)
                    ->max('position') + 1;
            }

            $material->save();
            $this->syncAttachments($material, $user, $data['file_ids'] ?? [], $data['links'] ?? []);
            // Images and files placed inside the text.
            $this->postFiles->handle($material, $user, (string) $material->body);

            // Students hear about it when it becomes visible, not on every edit.
            if (! $wasPublished && $material->isPublished()) {
                MaterialPublished::dispatch($material);
            }

            return $material;
        });
    }

    /**
     * Only files this person uploaded, or files the material already had (a
     * co-teacher editing keeps them), so nobody can attach someone else's
     * upload by guessing its id.
     *
     * @param  list<int>  $fileIds
     * @param  list<array{url: string, title?: string|null}>  $links
     */
    private function syncAttachments(Material $material, User $user, array $fileIds, array $links): void
    {
        $kept = $material->attachments()->where('kind', 'file')->pluck('file_id')->all();
        $allowed = File::query()
            ->whereIn('id', $fileIds)
            ->where(fn ($q) => $q->where('uploader_id', $user->id)->orWhereIn('id', $kept))
            ->pluck('id')
            ->all();

        // Files inside the text are not in the form's list. The ones already here
        // stay, whoever uploaded them; new ones are added by AttachPostFiles.
        preg_match_all('#/files/(\d+)#', (string) $material->body, $m);
        $inText = array_values(array_diff(array_intersect($kept, array_map('intval', $m[1])), $allowed));

        $material->attachments()->delete();
        $position = 0;

        foreach ($fileIds as $fileId) {
            if (in_array($fileId, $allowed, true)) {
                $material->attachments()->create(['kind' => 'file', 'file_id' => $fileId, 'position' => $position++]);
            }
        }

        foreach ($inText as $fileId) {
            $material->attachments()->create(['kind' => 'file', 'file_id' => $fileId, 'position' => $position++]);
        }

        foreach ($links as $link) {
            $material->attachments()->create([
                'kind' => 'link',
                'url' => $link['url'],
                'title' => isset($link['title']) && trim($link['title']) !== '' ? trim($link['title']) : null,
                'position' => $position++,
            ]);
        }
    }

    /** Swap with the neighbour above or below in the same unit. */
    public function move(Material $material, int $direction): void
    {
        DB::transaction(function () use ($material, $direction) {
            $siblings = Material::query()
                ->where('course_id', $material->course_id)
                ->where('module_id', $material->module_id)
                ->orderBy('position')->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->values();
            $index = $siblings->search(fn (Material $m) => $m->id === $material->id);
            $target = $index === false ? null : $siblings->get($index + $direction);

            if ($target === null) {
                return;
            }

            $order = $siblings->all();
            [$order[$index], $order[$index + $direction]] = [$order[$index + $direction], $order[$index]];

            foreach ($order as $position => $m) {
                if ($m->position !== $position) {
                    $m->update(['position' => $position]);
                }
            }
        });
    }
}
