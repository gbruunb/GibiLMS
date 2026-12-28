<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Courses\Queries\SearchQuery;
use App\Support\Inertia\Deferred;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class SearchController extends Controller
{
    public function __invoke(Request $request, SearchQuery $search): Response
    {
        $term = $request->string('q')->trim()->limit(100, '')->toString();

        return Inertia::render('search', [
            'q' => $term,
            'results' => mb_strlen($term) >= 2 ? Deferred::prop(fn () => $search->handle($request->user(), $term)) : null,
        ]);
    }
}
