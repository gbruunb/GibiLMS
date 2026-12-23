<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Models\Comment;
use Illuminate\Database\Eloquent\Model;

/**
 * Public comments on an assignment section, private ones on a submission (COM-1).
 */
final class PostComment
{
    public function handle(Model $commentable, User $author, string $visibility, string $body): Comment
    {
        return Comment::query()->create([
            'commentable_type' => $commentable->getMorphClass(),
            'commentable_id' => $commentable->getKey(),
            'author_id' => $author->id,
            'visibility' => $visibility,
            'body' => trim($body),
        ]);
    }
}
