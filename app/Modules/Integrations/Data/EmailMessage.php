<?php

namespace App\Modules\Integrations\Data;

/**
 * One templated email for FastUNB: template key from config/services.php,
 * recipient, and template variables. No HTML: FastUNB renders the template.
 */
final readonly class EmailMessage
{
    /**
     * @param  array<string, string>  $variables
     */
    public function __construct(
        public string $template,
        public string $email,
        public ?string $firstName = null,
        public ?string $lastName = null,
        public array $variables = [],
    ) {}
}
