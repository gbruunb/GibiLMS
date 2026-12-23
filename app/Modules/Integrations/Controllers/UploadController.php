<?php

namespace App\Modules\Integrations\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Integrations\Actions\CompleteUpload;
use App\Modules\Integrations\Actions\StartUpload;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use App\Modules\Integrations\Models\File;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * JSON endpoints for the browser uploader (resources/js/lib/upload.ts).
 */
final class UploadController extends Controller
{
    /** Office, PDF, images, archives, text and media. */
    public const ALLOWED_EXTENSIONS = 'pdf,doc,docx,xls,xlsx,ppt,pptx,odt,ods,odp,txt,csv,md,rtf,png,jpg,jpeg,gif,webp,heic,zip,rar,7z,mp3,m4a,mp4,mov,py,java,c,cpp,js,ts,html,css,ipynb,sql';

    public function store(Request $request, StartUpload $start): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'regex:/\.('.str_replace(',', '|', self::ALLOWED_EXTENSIONS).')$/i'],
            'size' => ['required', 'integer', 'min:1', 'max:'.File::MAX_BYTES],
            'mime' => ['nullable', 'string', 'max:150'],
        ], [
            'size.max' => __('The file is larger than 100 MB. Reduce its size or attach a Google Drive link instead.'),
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

    public function download(File $file, FileStorage $storage): RedirectResponse
    {
        $this->authorize('view', $file);
        abort_unless($file->isReady(), 404);

        return redirect()->away($storage->temporaryUrl($file->storage_key, $file->original_name));
    }
}
