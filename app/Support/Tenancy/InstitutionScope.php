<?php

namespace App\Support\Tenancy;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * @implements Scope<Model>
 */
final class InstitutionScope implements Scope
{
    /**
     * @param  Builder<covariant Model>  $builder
     */
    public function apply(Builder $builder, Model $model): void
    {
        $current = Tenancy::current();

        if ($current->isBypassed()) {
            return;
        }

        $id = $current->id() ?? throw MissingInstitutionContext::forModel($model::class);

        $builder->where($model->qualifyColumn('institution_id'), $id);
    }
}
