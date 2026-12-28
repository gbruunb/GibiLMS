<?php

namespace App\Modules\Quizzes\Data;

use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Quizzes\Enums\RevealMode;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizOption;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Quizzes\Models\QuizSettings;
use Illuminate\Support\Collection;

/**
 * Shapes quiz data for the browser. The answer key (is_correct,
 * accepted_answers) is included only when $withKey is true: in the builder for
 * staff, or once the key is revealed (QUIZ-8). Tests check the student
 * payload never carries it early.
 */
final class QuizPresenter
{
    /**
     * @param  list<int>|null  $optionOrder
     * @return array<string, mixed>
     */
    public static function question(QuizQuestion $q, bool $withKey, ?array $optionOrder = null): array
    {
        $options = $q->options;

        if ($optionOrder !== null) {
            $byId = $options->keyBy('id');
            $options = collect($optionOrder)->map(fn ($id) => $byId->get($id))->filter()->values();
        }

        $question = [
            'id' => $q->id,
            'type' => $q->type->value,
            'prompt' => $q->prompt,
            'points' => $q->points,
            'imageUrl' => $q->image_file_id ? route('files.download', ['file' => $q->image_file_id]) : null,
            'options' => $options->map(fn (QuizOption $o) => array_filter([
                'id' => $o->id,
                'label' => $o->label,
                'isCorrect' => $withKey ? $o->is_correct : null,
            ], fn ($v) => $v !== null))->values()->all(),
        ];

        // Without the key the field is left out, not sent empty: nothing in
        // the student's page even names the answers (QUIZ-8).
        if ($withKey) {
            $question['acceptedAnswers'] = $q->accepted_answers ?? [];
        }

        return $question;
    }

    /**
     * Questions of one attempt, in the order this student sees them.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function attemptQuestions(QuizAttempt $attempt, bool $withKey): array
    {
        $ids = $attempt->layout['questions'] ?? [];
        $questions = QuizQuestion::query()->with('options')->whereIn('id', $ids)->get()->keyBy('id');

        return collect($ids)
            ->map(fn (int $id) => $questions->get($id))
            ->filter()
            ->map(fn (QuizQuestion $q) => self::question($q, $withKey, $attempt->layout['options'][$q->id] ?? null))
            ->values()
            ->all();
    }

    /**
     * @param  Collection<int, QuizAnswer>  $answers
     * @return array<int, array{answer: mixed, savedAt: string, points: string|null, needsReview: bool}>
     */
    public static function answers(Collection $answers, bool $withPoints): array
    {
        $out = [];

        foreach ($answers as $a) {
            $out[$a->question_id] = [
                'answer' => $a->answer,
                'savedAt' => $a->saved_at->toIso8601String(),
                'points' => $withPoints ? $a->points : null,
                'needsReview' => $a->needs_review,
            ];
        }

        return $out;
    }

    /** QUIZ-7: has the instructor's chosen moment for the key arrived? */
    public static function isRevealed(QuizSettings $settings, AssignmentSection $as, ?QuizAttempt $attempt): bool
    {
        // Never while this student can still change the answers (QUIZ-8).
        if ($attempt === null || $attempt->isOpen()) {
            return false;
        }

        return match ($settings->reveal_mode) {
            RevealMode::AfterSubmit => true,
            // Without a closing time others can still start, so the instructor decides.
            RevealMode::AfterClose => $settings->revealed_at !== null || $as->isClosed(),
            RevealMode::Manual => $settings->revealed_at !== null,
        };
    }
}
