<?php

namespace App\Support\Audit;

use App\Models\User;
use App\Support\Tenancy\Tenancy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Append-only audit trail (backend-design section 16).
 */
final class AuditLogger
{
    /**
     * @param  array<string, mixed>  $meta
     */
    public function record(string $action, ?Model $subject = null, array $meta = [], ?User $actor = null): void
    {
        DB::table('audit_logs')->insert([
            'institution_id' => Tenancy::id(),
            'actor_id' => $actor->id ?? auth()->id(),
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'meta' => json_encode($meta, JSON_THROW_ON_ERROR),
            'ip' => request()->ip(),
            'created_at' => now(),
        ]);
    }
}
