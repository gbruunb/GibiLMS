<?php

use App\Models\User;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Integrations\Models\File;
use App\Support\Markdown;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\Classroom;

function discussion(Classroom $class, User $author, string $body = 'Question?'): Announcement
{
    return $class->run(fn () => Announcement::query()->create([
        'section_id' => $class->section->id, 'author_id' => $author->id, 'kind' => 'discussion', 'body' => $body,
    ]));
}

test('a student posting goes to Discussion and is told so', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)
        ->post($class->url("sections/{$class->section->id}/announcements"), ['body' => 'Is the lab due Friday?', 'kind' => 'announcement'])
        ->assertRedirect()
        ->assertInertiaFlash('toast.message', __('Posted in Discussion.'));

    expect($class->run(fn () => Announcement::query()->latest('id')->first()->kind))->toBe('discussion');
});

test('anyone in the section replies in a discussion thread; announcements take no replies', function () {
    $class = Classroom::make();
    $post = discussion($class, $class->student);
    $announcement = $class->run(fn () => Announcement::query()->create(['section_id' => $class->section->id, 'author_id' => $class->instructor->id, 'kind' => 'announcement', 'body' => 'News']));

    $this->actingAs($class->ta)
        ->postJson($class->url("announcements/{$post->id}/replies"), ['body' => 'Yes, **Friday**.'])
        ->assertCreated()
        ->assertJsonPath('replies.0.author', $class->ta->name)
        ->assertJsonPath('replies.0.html', "<p>Yes, <strong>Friday</strong>.</p>\n");

    $this->actingAs($class->student)
        ->postJson($class->url("announcements/{$announcement->id}/replies"), ['body' => 'Thanks'])
        ->assertForbidden();

    $outsider = User::factory()->create();
    Classroom::member($class->institution, $outsider);
    $this->actingAs($outsider)->getJson($class->url("announcements/{$post->id}/thread"))->assertNotFound();
});

test('new posts and replies count as unread until seen, per tab', function () {
    $class = Classroom::make();
    $post = discussion($class, $class->instructor);

    $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}"))
        ->assertInertia(fn (Assert $page) => $page->loadDeferredProps(fn (Assert $r) => $r
            ->where('stream.unread.discussion', 1)
            ->where('stream.items.0.unread', true)));

    // The Discussion list was on screen.
    $this->actingAs($class->student)
        ->postJson($class->url("sections/{$class->section->id}/stream/read"), ['kind' => 'discussion'])
        ->assertJson(['discussion' => 0]);

    // A reply by someone else makes the thread new again, until it is opened.
    $this->actingAs($class->ta)->postJson($class->url("announcements/{$post->id}/replies"), ['body' => 'See above']);

    $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}"))
        ->assertInertia(fn (Assert $page) => $page->loadDeferredProps(fn (Assert $r) => $r
            ->where('stream.unread.discussion', 1)
            ->where('stream.items.0.newReplies', 1)));

    $this->actingAs($class->student)->getJson($class->url("announcements/{$post->id}/thread"))->assertOk();

    $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}"))
        ->assertInertia(fn (Assert $page) => $page->loadDeferredProps(fn (Assert $r) => $r
            ->where('stream.unread.discussion', 0)));

});

test('files placed in a post open for the whole section, and only own uploads count', function () {
    $class = Classroom::make();
    $file = $class->run(fn () => File::query()->create(['uploader_id' => $class->instructor->id, 'storage_key' => 'k/'.uniqid(), 'original_name' => 'slides.pdf', 'mime' => 'application/pdf', 'size' => 1, 'status' => 'ready']));
    $url = $class->url("files/{$file->id}");

    $this->actingAs($class->student)->get($url)->assertNotFound();

    $this->actingAs($class->instructor)->post($class->url("sections/{$class->section->id}/announcements"), [
        'body' => "Slides: [slides.pdf]({$url})", 'kind' => 'announcement',
    ]);

    $this->actingAs($class->student)->get($url)->assertRedirect();
});

test('markdown is escaped, colours are limited, and images only come from uploads', function () {
    $html = Markdown::toHtml('<b>x</b> [red]{.red} [x]{.pink} ![a](https://evil.test/p.png) ![b](/u/x/files/3)');

    expect($html)->toContain('&lt;b&gt;x&lt;/b&gt;')
        ->toContain('<span class="md-color md-red">red</span>')
        ->toContain('[x]{.pink}')
        ->not->toContain('evil.test')
        ->toContain('<img src="/u/x/files/3"');
});

test('an address whose link was removed in the editor stays plain text', function () {
    // The editor writes a non-link address as `https\://` or `www\.`.
    $html = Markdown::toHtml('see https\://example.com and www\.example.org, or [the site](https://example.net)');

    expect($html)->toContain('see https://example.com and www.example.org')
        ->not->toContain('href="https://example.com"')
        ->not->toContain('example.org"')
        ->toContain('<a href="https://example.net">the site</a>');
});
