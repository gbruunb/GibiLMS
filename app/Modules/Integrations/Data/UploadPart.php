<?php

namespace App\Modules\Integrations\Data;

final readonly class UploadPart
{
    public function __construct(public int $number, public string $etag) {}
}
