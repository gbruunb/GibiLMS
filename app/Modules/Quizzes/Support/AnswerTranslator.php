<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Quizzes\Enums\QuestionType;
use App\Modules\Quizzes\Models\QuizQuestion;
use Illuminate\Support\Arr;

/**
 * Reads an answer given on one version of a question as an answer to another.
 * Choices are saved by option id, and every version has its own ids, so they
 * are matched through option_key. A choice that no longer exists is dropped.
 */
final class AnswerTranslator
{
    public static function translate(QuizQuestion $from, QuizQuestion $to, mixed $answer): mixed
    {
        if ($from->id === $to->id) {
            return $answer;
        }

        if ($to->options->isEmpty()) {
            // A choice is not text: its id must not be compared with accepted answers.
            return $from->options->isEmpty() ? $answer : null;
        }

        $keys = $from->options->pluck('option_key', 'id');
        $ids = $to->options->pluck('id', 'option_key');
        $chosen = [];

        foreach (Arr::wrap($answer) as $id) {
            $key = is_numeric($id) ? $keys->get((int) $id) : null;

            if ($key !== null && $ids->has($key)) {
                $chosen[] = (int) $ids->get($key);
            }
        }

        if ($to->type === QuestionType::MultipleChoice) {
            return $chosen;
        }

        return count($chosen) === 1 ? $chosen[0] : null;
    }
}
