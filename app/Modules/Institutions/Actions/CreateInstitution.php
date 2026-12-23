<?php

namespace App\Modules\Institutions\Actions;

use App\Modules\Courses\Actions\CreateInvitation;
use App\Modules\Institutions\Models\Institution;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Facades\DB;

/**
 * Platform admin adds a university and invites its first admin (spec role table).
 */
final class CreateInstitution
{
    public function __construct(private CreateInvitation $invite) {}

    /**
     * @param  list<string>  $emailDomains
     */
    public function handle(string $name, string $slug, string $adminEmail, array $emailDomains = [], string $locale = 'th'): Institution
    {
        return DB::transaction(function () use ($name, $slug, $adminEmail, $emailDomains, $locale) {
            $institution = Institution::query()->create([
                'name' => $name,
                'slug' => $slug,
                'email_domains' => $emailDomains,
                'locale' => $locale,
                'settings' => [],
                'status' => 'active',
            ]);

            Tenancy::run($institution, fn () => $this->invite->handle($adminEmail, 'institution_admin'));

            return $institution;
        });
    }
}
