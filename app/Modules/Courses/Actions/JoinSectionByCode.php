<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Section;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Join codes grant the student role only (answer to backend-design section 20).
 * The institution comes from the section, never from the user's input.
 */
final class JoinSectionByCode
{
    public function __construct(private EnrollUser $enroll) {}

    public function find(string $code): ?Section
    {
        $code = strtoupper(trim($code));

        return Tenancy::acrossInstitutions(fn () => Section::query()
            ->with(['course', 'institution'])
            ->where('join_code', $code)
            ->where('join_code_enabled', true)
            ->whereNull('archived_at')
            ->whereHas('institution', fn ($q) => $q->where('status', 'active'))
            ->first());
    }

    public function handle(User $user, string $code): Section
    {
        $section = $this->find($code) ?? throw ValidationException::withMessages([
            'code' => __('This code does not match an open class. Check it with your instructor.'),
        ]);

        Tenancy::run($section->institution_id, fn () => DB::transaction(
            fn () => $this->enroll->handle($section, $user, EnrollmentRole::Student),
        ));

        return $section;
    }
}
