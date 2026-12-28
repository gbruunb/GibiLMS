<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Events\AnnouncementPosted;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Section;

/**
 * Staff post announcements (and may pin them); everyone may start a
 * discussion. They live in separate lists (P7, ANN-1).
 */
final class PostAnnouncement
{
    public function handle(Section $section, User $author, string $body, bool $asStaff, bool $announcement, bool $pinned): Announcement
    {
        $kind = $asStaff && $announcement ? 'announcement' : 'discussion';

        $post = Announcement::query()->create([
            'section_id' => $section->id,
            'author_id' => $author->id,
            'kind' => $kind,
            'body' => trim($body),
            'pinned_at' => $kind === 'announcement' && $pinned ? now() : null,
        ]);

        app(AttachPostFiles::class)->handle($post, $author, $post->body);

        if ($kind === 'announcement') {
            AnnouncementPosted::dispatch($post);
        }

        return $post;
    }
}
