<?php

/*
|--------------------------------------------------------------------------
| Architecture rules
|--------------------------------------------------------------------------
|
| Enforces the layering in docs/backend-design.md. A rule on a module that
| has no classes yet passes, so every rule is in force from day one.
|
*/

const MODULES = [
    'Institutions',
    'Courses',
    'Assignments',
    'Submissions',
    'Quizzes',
    'Grading',
    'Notifications',
    'Integrations',
];

arch('php preset')->preset()->php();

arch('security preset')->preset()->security();

arch('no debugging calls are left in app code')
    ->expect('App')
    ->not->toUse(['dd', 'dump', 'ray', 'var_dump']);

foreach (MODULES as $module) {
    $ns = "App\\Modules\\{$module}";

    arch("{$module}: actions know nothing about HTTP or screens")
        ->expect("{$ns}\\Actions")
        ->not->toUse([
            'Illuminate\Http',
            'Illuminate\Routing',
            'Illuminate\Support\Facades\Request',
            'Illuminate\Support\Facades\Session',
            'Illuminate\Support\Facades\Redirect',
            'Inertia',
        ]);

    arch("{$module}: actions expose a single handle method")
        ->expect("{$ns}\\Actions")
        ->classes()
        ->toHaveMethod('handle');

    arch("{$module}: models never call external systems")
        ->expect("{$ns}\\Models")
        ->not->toUse([
            'Illuminate\Http',
            'Illuminate\Support\Facades\Http',
            'Illuminate\Support\Facades\Mail',
            'Illuminate\Support\Facades\Storage',
            // Integrations' models (files, attachments) are fine; its clients are not.
            'App\Modules\Integrations\Contracts',
            'App\Modules\Integrations\Services',
        ]);

    arch("{$module}: controllers are named and based correctly")
        ->expect("{$ns}\\Controllers")
        ->classes()
        ->toHaveSuffix('Controller')
        ->toExtend('App\Http\Controllers\Controller');

    arch("{$module}: policies are named correctly")
        ->expect("{$ns}\\Policies")
        ->classes()
        ->toHaveSuffix('Policy');

    arch("{$module}: events carry no behaviour of their own")
        ->expect("{$ns}\\Events")
        ->classes()
        ->not->toUse(['Illuminate\Support\Facades\DB', 'Illuminate\Http']);

    foreach (MODULES as $other) {
        if ($other === $module) {
            continue;
        }

        arch("{$module}: does not reach into the internals of {$other}")
            ->expect($ns)
            ->not->toUse([
                "App\\Modules\\{$other}\\Controllers",
                "App\\Modules\\{$other}\\Policies",
                "App\\Modules\\{$other}\\Listeners",
                "App\\Modules\\{$other}\\Jobs",
            ]);
    }
}
