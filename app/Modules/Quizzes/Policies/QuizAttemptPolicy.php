<?php

namespace App\Modules\Quizzes\Policies;

use App\Models\User;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Quizzes\Models\QuizAttempt;
use Illuminate\Auth\Access\Response;

final class QuizAttemptPolicy
{
    public function __construct(private SectionRoles $roles) {}

    public function answer(User $user, QuizAttempt $attempt): Response
    {
        return $attempt->submission->user_id === $user->id ? Response::allow() : Response::denyAsNotFound();
    }

    public function view(User $user, QuizAttempt $attempt): Response
    {
        return $attempt->submission->user_id === $user->id || $this->roles->isStaff($user, $attempt->submission->assignmentSection->section_id)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function grade(User $user, QuizAttempt $attempt): Response
    {
        return $this->roles->isStaff($user, $attempt->submission->assignmentSection->section_id) ? Response::allow() : Response::denyAsNotFound();
    }
}
