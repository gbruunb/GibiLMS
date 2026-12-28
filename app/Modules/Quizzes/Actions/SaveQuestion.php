<?php

namespace App\Modules\Quizzes\Actions;

use App\Modules\Assignments\Models\Assignment;
use App\Modules\Grading\Support\GradebookCalculator;
use App\Modules\Quizzes\Enums\QuestionType;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizOption;
use App\Modules\Quizzes\Models\QuizQuestion;
use BcMath\Number;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Adds or edits a question. Once anyone has started the quiz, an edit makes a
 * new version and keeps the old one for existing attempts (QUIZ-10). The
 * quiz's points always equal the sum of its current questions.
 */
final class SaveQuestion
{
    public function hasStarted(Assignment $quiz): bool
    {
        return QuizAttempt::query()->whereHas('submission.assignmentSection', fn ($q) => $q->where('assignment_id', $quiz->id))->exists();
    }

    /**
     * @param  array{type: string, prompt: string, points: string|float, image_file_id?: int|null, options?: list<array{id?: int|null, label: string, is_correct?: bool}>, accepted_answers?: list<string>}  $data
     * @return array{question: QuizQuestion, revised: bool}
     */
    public function handle(Assignment $quiz, array $data, ?QuizQuestion $existing = null): array
    {
        $type = QuestionType::from($data['type']);
        $this->validate($type, $data);

        return DB::transaction(function () use ($quiz, $data, $type, $existing) {
            $revised = $existing !== null && $this->hasStarted($quiz);

            if ($revised) {
                $existing->update(['superseded_at' => now()]);
            }

            $question = $existing !== null && ! $revised ? $existing : new QuizQuestion([
                'assignment_id' => $quiz->id,
                'question_key' => $existing->question_key ?? (string) Str::uuid(),
                'version' => ($existing->version ?? 0) + 1,
                'position' => $existing->position ?? ((int) QuizQuestion::query()->where('assignment_id', $quiz->id)->whereNull('superseded_at')->max('position') + 1),
            ]);

            $question->fill([
                'type' => $type,
                'prompt' => $data['prompt'],
                'points' => $data['points'],
                'image_file_id' => $data['image_file_id'] ?? null,
                'accepted_answers' => $type === QuestionType::ShortText ? array_values(array_filter(array_map('trim', $data['accepted_answers'] ?? []))) : null,
            ])->save();

            // Read before the old rows go: the same choice keeps its key.
            $options = $this->withKeys($this->options($type, $data), $type, $existing);
            $question->options()->delete();
            foreach ($options as $position => $option) {
                $question->options()->create(['option_key' => $option['option_key'], 'label' => $option['label'], 'is_correct' => (bool) ($option['is_correct'] ?? false), 'position' => $position]);
            }

            $this->syncPoints($quiz);

            return ['question' => $question, 'revised' => $revised];
        });
    }

    public function remove(Assignment $quiz, QuizQuestion $question): void
    {
        DB::transaction(function () use ($quiz, $question) {
            if ($this->hasStarted($quiz)) {
                $question->update(['superseded_at' => now()]);
            } else {
                $question->options()->delete();
                $question->delete();
            }

            $this->syncPoints($quiz);
        });
    }

    public function syncPoints(Assignment $quiz): void
    {
        $total = QuizQuestion::query()->where('assignment_id', $quiz->id)->whereNull('superseded_at')->pluck('points')
            ->reduce(fn (Number $sum, $p) => $sum + new Number(GradebookCalculator::numeric($p) ?? '0'), new Number('0'));

        $quiz->update(['max_points' => $total->round(2)->value]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return list<array{id?: int|null, label: string, is_correct?: bool}>
     */
    private function options(QuestionType $type, array $data): array
    {
        if ($type === QuestionType::TrueFalse) {
            $trueIsCorrect = (bool) ($data['options'][0]['is_correct'] ?? true);

            return [['label' => __('True'), 'is_correct' => $trueIsCorrect], ['label' => __('False'), 'is_correct' => ! $trueIsCorrect]];
        }

        /** @var list<array{id?: int|null, label: string, is_correct?: bool}> */
        return $type->hasOptions() ? array_values($data['options'] ?? []) : [];
    }

    /**
     * Gives each choice the key it had in the version being edited: by its id,
     * else by the same text (true/false: by place). New choices get a new key.
     *
     * @param  list<array{id?: int|null, label: string, is_correct?: bool}>  $options
     * @return list<array{option_key: string, label: string, is_correct?: bool}>
     */
    private function withKeys(array $options, QuestionType $type, ?QuizQuestion $existing): array
    {
        $old = $existing?->options()->orderBy('position')->get() ?? collect();
        $byPlace = $type === QuestionType::TrueFalse && $existing?->type === QuestionType::TrueFalse;
        $keys = [];

        foreach ($options as $position => $option) {
            $match = $byPlace ? $old->get($position) : $old->firstWhere('id', $option['id'] ?? null);
            $keys[$position] = $match !== null && ! in_array($match->option_key, $keys, true) ? $match->option_key : null;
        }

        foreach ($options as $position => $option) {
            $keys[$position] ??= $old->first(fn (QuizOption $o) => $o->label === $option['label'] && ! in_array($o->option_key, $keys, true))->option_key
                ?? (string) Str::uuid();
        }

        return array_map(fn (array $option, int $position) => [...$option, 'option_key' => $keys[$position]], $options, array_keys($options));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function validate(QuestionType $type, array $data): void
    {
        $options = $data['options'] ?? [];
        $correct = count(array_filter($options, fn ($o) => (bool) ($o['is_correct'] ?? false)));

        $error = match (true) {
            in_array($type, [QuestionType::SingleChoice, QuestionType::MultipleChoice], true) && count($options) < 2 => __('Add at least two choices.'),
            $type === QuestionType::SingleChoice && $correct !== 1 => __('Mark exactly one correct choice.'),
            $type === QuestionType::MultipleChoice && $correct < 1 => __('Mark at least one correct choice.'),
            $type === QuestionType::ShortText && array_filter($data['accepted_answers'] ?? [], fn ($a) => trim((string) $a) !== '') === [] => __('Add at least one accepted answer.'),
            default => null,
        };

        if ($error !== null) {
            throw ValidationException::withMessages(['question' => $error]);
        }
    }
}
