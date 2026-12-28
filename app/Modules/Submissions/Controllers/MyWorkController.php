<?php

namespace App\Modules\Submissions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Submissions\Queries\MyWorkQuery;
use App\Support\Inertia\Deferred;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Home page: what is due, across every course (spec: students know what is
 * pending from the first page).
 */
final class MyWorkController extends Controller
{
    public function __invoke(Request $request, MyWorkQuery $query): Response
    {
        $user = $request->user();

        return Inertia::render('my-work', [
            'items' => Deferred::prop(fn () => $query->forStudent($user)),
            'toReview' => Deferred::prop(fn () => $query->toReview($user)),
        ]);
    }
}
