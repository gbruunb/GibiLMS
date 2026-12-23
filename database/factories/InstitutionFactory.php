<?php

namespace Database\Factories;

use App\Modules\Institutions\Models\Institution;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Institution>
 */
class InstitutionFactory extends Factory
{
    protected $model = Institution::class;

    public function definition(): array
    {
        $name = fake()->unique()->company();

        return [
            'name' => $name,
            'slug' => Str::slug(Str::limit($name, 30, '')).'-'.Str::lower(Str::random(4)),
            'email_domains' => [],
            'locale' => 'th',
            'settings' => [],
            'status' => 'active',
        ];
    }
}
