<?php

namespace App\Modules\Integrations\Data;

use Carbon\CarbonImmutable;

/** The parts of a Drive file the LMS uses. */
final readonly class DriveFile
{
    public function __construct(
        public string $id,
        public string $name,
        public string $mimeType,
        public ?string $version,
        public ?CarbonImmutable $modifiedAt,
        public ?string $webViewLink,
        public ?int $size,
    ) {}

    /** Google Docs, Sheets and Slides have no binary; they are exported. */
    public function isGoogleWorkspace(): bool
    {
        return str_starts_with($this->mimeType, 'application/vnd.google-apps.');
    }

    /**
     * @param  array<string, mixed>  $json
     */
    public static function fromApi(array $json): self
    {
        return new self(
            id: (string) ($json['id'] ?? ''),
            name: (string) ($json['name'] ?? ''),
            mimeType: (string) ($json['mimeType'] ?? 'application/octet-stream'),
            version: isset($json['version']) ? (string) $json['version'] : null,
            modifiedAt: isset($json['modifiedTime']) ? CarbonImmutable::parse((string) $json['modifiedTime']) : null,
            webViewLink: isset($json['webViewLink']) ? (string) $json['webViewLink'] : null,
            size: isset($json['size']) ? (int) $json['size'] : null,
        );
    }
}
