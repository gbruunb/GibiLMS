<?php

use App\Support\Markdown;
use Tests\TestCase;

// Boots Laravel for config('app.url'), without a database.
uses(TestCase::class);

test('raw HTML is shown as text, never run', function () {
    $html = Markdown::toHtml('<b>x</b> <script>alert(1)</script>');

    expect($html)->toContain('&lt;b&gt;x&lt;/b&gt;')
        ->toContain('&lt;script&gt;')
        ->not->toContain('<script>');
});

test('colours come only from the palette', function () {
    $html = Markdown::toHtml('[red]{.red} [blue]{.blue} [x]{.pink}');

    expect($html)->toContain('<span class="md-color md-red">red</span>')
        ->toContain('<span class="md-color md-blue">blue</span>')
        ->toContain('[x]{.pink}');
});

test('images load only from files uploaded here', function () {
    config(['app.url' => 'https://lms.test']);

    $html = Markdown::toHtml('![a](https://evil.test/p.png) ![b](/u/x/files/3) ![c](https://lms.test/u/x/files/4) ![d](https://lms.test/other.png)');

    expect($html)->not->toContain('evil.test')
        ->toContain('<img src="/u/x/files/3"')
        ->toContain('<img src="https://lms.test/u/x/files/4"')
        ->not->toContain('other.png"');
});

test('unsafe links are dropped', function () {
    $html = Markdown::toHtml('[click](javascript:alert(1)) [ok](https://example.com)');

    expect($html)->not->toContain('javascript:')
        ->toContain('<a href="https://example.com">ok</a>');
});

test('an address whose link was removed in the editor stays plain text', function () {
    // The editor writes a non-link address as `https\://` or `www\.`.
    $html = Markdown::toHtml('see https\://example.com and www\.example.org, or [the site](https://example.net)');

    expect($html)->toContain('see https://example.com and www.example.org')
        ->not->toContain('href="https://example.com"')
        ->not->toContain('example.org"')
        ->toContain('<a href="https://example.net">the site</a>');
});

test('a bare address typed in Markdown becomes a link', function () {
    expect(Markdown::toHtml('see https://example.com'))->toContain('<a href="https://example.com">https://example.com</a>');
});

test('a new line is a new line on screen, like a chat', function () {
    expect(Markdown::toHtml("one\ntwo"))->toContain("one<br>\ntwo");
});
