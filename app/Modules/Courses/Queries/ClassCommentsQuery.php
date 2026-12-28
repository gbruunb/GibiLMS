<?php

namespace App\Modules\Courses\Queries;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Support\SectionRoles;

/** Class comments on one published assignment: everyone in the section sees them (COM-1). */
final class ClassCommentsQuery
{
    /**
     * @return list<array<string, mixed>>
     */
    public function for(AssignmentSection $as, ?User $viewer = null): array
    {
        // The author removes their own; the section's staff remove any.
        $staff = $viewer !== null && app(SectionRoles::class)->isStaff($viewer, $as->section_id);

        return array_values(Comment::query()
            ->with('author')
            ->where('commentable_type', $as->getMorphClass())
            ->where('commentable_id', $as->id)
            ->where('visibility', 'public')
            ->orderBy('id')
            ->get()
            ->map(fn (Comment $c) => [
                'id' => $c->id,
                'author' => $c->author->name ?? __('Deleted user'),
                'body' => $c->body,
                'at' => $c->created_at->toIso8601String(),
                'visibility' => 'public',
                'canDelete' => $viewer !== null && ($staff || $c->author_id === $viewer->id),
            ])
            ->all());
    }
}
