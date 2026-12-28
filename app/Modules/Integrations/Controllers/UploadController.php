<?php

namespace App\Modules\Integrations\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Integrations\Actions\CompleteUpload;
use App\Modules\Integrations\Actions\StartUpload;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use App\Modules\Integrations\Exceptions\StorageUnavailable;
use App\Modules\Integrations\Models\File;
use App\Modules\Integrations\Services\R2Usage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * JSON endpoints for the browser uploader (resources/js/lib/upload.ts).
 */
final class UploadController extends Controller
{
    /** Office, PDF, images, archives, text and media. */
    public const ALLOWED_EXTENSIONS = 'pdf,doc,docx,xls,xlsx,ppt,pptx,odt,ods,odp,txt,csv,md,rtf,png,jpg,jpeg,gif,webp,heic,zip,rar,7z,mp3,m4a,mp4,mov,py,java,c,cpp,js,ts,html,css,ipynb,sql';

    /**
     * Several files chosen at once: is there room for all of them? Checked
     * before any starts, so a batch never stops halfway.
     */
    public function check(Request $request, R2Usage $usage): JsonResponse
    {
        $data = $request->validate([
            'sizes' => ['required', 'array', 'max:50'],
            'sizes.*' => ['integer', 'min:1', 'max:'.File::MAX_BYTES],
        ]);
        $sizes = array_map('intval', $data['sizes']);
        $parts = array_sum(array_map(fn (int $size) => max(1, (int) ceil($size / FileStorage::PART_SIZE)), $sizes));

        if (config('services.file_storage') === 'r2' && $usage->uploadBlocked(array_sum($sizes), $parts + 2 * count($sizes)) !== null) {
            throw StorageUnavailable::full();
        }

        return response()->json(['ok' => true]);
    }

    public function store(Request $request, StartUpload $start): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'regex:/\.('.str_replace(',', '|', self::ALLOWED_EXTENSIONS).')$/i'],
            'size' => ['required', 'integer', 'min:1', 'max:'.File::MAX_BYTES],
            'mime' => ['nullable', 'string', 'max:150'],
        ], [
            'size.max' => __('The file is larger than 100 MB. Reduce its size or attach a link instead.'),
            'name.regex' => __('This file type is not accepted. Use PDF, Office, images, ZIP or text files.'),
        ]);

        $result = $start->handle($request->user(), $data['name'], (int) $data['size'], $data['mime'] ?: 'application/octet-stream');

        return response()->json([
            'id' => $result['file']->id,
            'partSize' => $result['partSize'],
            'parts' => $result['parts'],
            'uploaded' => [],
        ], 201);
    }

    /** Resume: which parts are already stored. */
    public function show(File $file, StartUpload $start, FileStorage $storage): JsonResponse
    {
        $this->authorize('upload', $file);

        return response()->json([
            'id' => $file->id,
            'status' => $file->status,
            'partSize' => FileStorage::PART_SIZE,
            'parts' => $file->isReady() ? [] : $start->partUrls($file),
            'uploaded' => $file->isReady() ? [] : array_map(
                fn (UploadPart $p) => ['number' => $p->number, 'etag' => $p->etag],
                $storage->uploadedParts($file->storage_key, (string) $file->upload_id),
            ),
        ]);
    }

    public function complete(Request $request, File $file, CompleteUpload $complete): JsonResponse
    {
        $this->authorize('upload', $file);
        $data = $request->validate([
            'parts' => ['required', 'array', 'min:1'],
            'parts.*.number' => ['required', 'integer', 'min:1'],
            'parts.*.etag' => ['required', 'string'],
        ]);

        $file = $complete->handle($file, array_values(array_map(fn (array $p) => new UploadPart((int) $p['number'], trim((string) $p['etag'], '"')), $data['parts'])));

        return response()->json(['id' => $file->id, 'name' => $file->original_name, 'size' => $file->size, 'status' => $file->status]);
    }

    public function download(File $file, FileStorage $storage, R2Usage $usage): RedirectResponse
    {
        $this->authorize('view', $file);
        abort_unless($file->isReady(), 404);

        // Downloads are Class B requests; past the free tier they stop too.
        if (config('services.file_storage') === 'r2' && $usage->downloadBlocked()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Downloads are paused for this month because the system\'s file storage reached its limit. Contact your system administrator.')]);

            return back();
        }

        if (config('services.file_storage') === 'r2') {
            $usage->recordClassB();
        }

        return redirect()->away($storage->temporaryUrl($file->storage_key, $file->original_name));
    }
}
