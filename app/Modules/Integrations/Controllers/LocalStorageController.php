<?php

namespace App\Modules\Integrations\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Services\LocalFileStorage;
use App\Support\DownloadName;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Stands in for R2's presigned URLs when FILE_STORAGE=local. Signed routes only.
 */
final class LocalStorageController extends Controller
{
    public function part(Request $request, string $upload, int $part, FileStorage $storage): Response
    {
        abort_unless($storage instanceof LocalFileStorage, 404);
        $etag = $storage->storePart($upload, $part, $request->getContent());

        return response('', 200, ['ETag' => '"'.$etag.'"', 'Access-Control-Expose-Headers' => 'ETag']);
    }

    public function file(Request $request, string $key, FileStorage $storage): Response
    {
        abort_unless($storage instanceof LocalFileStorage, 404);
        $content = $storage->read(base64_decode($key)) ?? abort(404);
        $name = $request->string('name')->toString() ?: 'file';

        return response($content, 200, [
            'Content-Type' => 'application/octet-stream',
            'Content-Disposition' => DownloadName::contentDisposition($name),
        ]);
    }
}
