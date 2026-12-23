<?php

use App\Models\User;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Route::middleware('web')->group(function () {
        Route::get('/_test/forbidden', fn () => abort(403));
        Route::get('/_test/throttled', fn () => abort(429, headers: ['Retry-After' => '30']));
        Route::get('/_test/broken', fn () => throw new RuntimeException('boom'));
    });
});

test('a guest opening a protected page gets the 401 page and the page is remembered', function () {
    $this->get(route('my-work'))
        ->assertUnauthorized()
        ->assertInertia(fn (Assert $page) => $page
            ->component('errors/show')
            ->where('status', 401)
            ->where('loginUrl', route('login'))
            ->where('homeUrl', route('login')));

    expect(session('url.intended'))->toBe(route('my-work'));
});

test('an unknown page gets the 404 page with a home link the server picked', function () {
    $this->get('/this-page-does-not-exist')
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page
            ->component('errors/show')
            ->where('status', 404)
            ->where('homeUrl', route('login')));

    $this->actingAs(User::factory()->create())
        ->get('/this-page-does-not-exist')
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page
            ->where('homeUrl', route('my-work'))
            ->where('loginUrl', null));
});

test('forbidden and throttled requests get the shared page', function () {
    $this->get('/_test/forbidden')
        ->assertForbidden()
        ->assertInertia(fn (Assert $page) => $page->component('errors/show')->where('status', 403));

    $this->get('/_test/throttled')
        ->assertTooManyRequests()
        ->assertInertia(fn (Assert $page) => $page->where('status', 429)->where('retryAfter', '30'));
});

test('server errors get the shared page when debug is off', function () {
    config(['app.debug' => false]);

    $this->get('/_test/broken')
        ->assertInternalServerError()
        ->assertInertia(fn (Assert $page) => $page->component('errors/show')->where('status', 500));
});

test('Inertia visits get the error page as an Inertia response', function () {
    $this->get('/this-page-does-not-exist', ['X-Inertia' => 'true'])
        ->assertNotFound()
        ->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'errors/show');
});

test('JSON requests keep JSON errors', function () {
    $this->getJson('/this-page-does-not-exist')
        ->assertNotFound()
        ->assertJsonStructure(['message']);
});
