<?php

namespace App\Modules\Integrations\Actions;

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use App\Modules\Integrations\Models\File;
use Illuminate\Validation\ValidationException;

final class CompleteUpload
{
    public function __construct(private FileStorage $storage) {}

    /**
     * @param  list<UploadPart>  $parts
     */
    public function handle(File $file, array $parts): File
    {
        if ($file->isReady()) {
            return $file;
        }

        $size = $this->storage->completeUpload($file->storage_key, (string) $file->upload_id, $parts);

        if ($size !== $file->size) {
            $file->update(['status' => 'failed']);

            throw ValidationException::withMessages([
                'file' => __('The file did not arrive complete (:got of :expected bytes). Upload it again.', ['got' => $size, 'expected' => $file->size]),
            ]);
        }

        $file->update(['status' => 'ready', 'upload_id' => null]);

        return $file;
    }
}
