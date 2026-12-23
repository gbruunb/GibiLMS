<?php

namespace App\Modules\Notifications\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * Delivery tracking only. Never stores the body or secret links (spec).
 * Not tenant scoped: password emails have no institution.
 *
 * @property int $id
 * @property int|null $institution_id
 * @property int|null $user_id
 * @property string $template
 * @property string|null $message_id
 * @property string $status
 * @property int $attempts
 * @property string|null $last_error
 * @property CarbonImmutable|null $expires_at
 */
#[Table('email_messages')]
#[Fillable(['institution_id', 'user_id', 'template', 'message_id', 'status', 'attempts', 'last_error', 'expires_at'])]
class EmailMessageLog extends Model
{
    protected function casts(): array
    {
        return ['expires_at' => 'datetime'];
    }
}
