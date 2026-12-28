<?php

namespace App\Modules\Quizzes\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Actions\PublishToSections;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Grading\Models\GradeCategory;
use App\Modules\Quizzes\Actions\RegradeQuiz;
use App\Modules\Quizzes\Actions\SaveQuestion;
use App\Modules\Quizzes\Actions\SaveQuiz;
use App\Modules\Quizzes\Data\QuizPresenter;
use App\Modules\Quizzes\Enums\QuestionType;
use App\Modules\Quizzes\Enums\RevealMode;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Quizzes\Models\QuizSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Quiz builder: questions, total points and a preview of what students see
 * (spec screen table).
 */
final class QuizBuilderController extends Controller
{
    public function create(Course $course): Response
    {
        $this->authorize('manage', $course);

        return Inertia::render('quizzes/edit', $this->props($course, null));
    }

    public function store(Request $request, Course $course, SaveQuiz $save, PublishToSections $publish): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $this->validated($request, $course);

        $quiz = DB::transaction(function () use ($course, $data, $request, $save, $publish) {
            $quiz = $save->handle($course, $data, $request->user());
            $publish->handle($quiz, $data['targets'] ?? []);

            Inertia::flash('toast', ['type' => 'success', 'message' => __('Quiz created. Add questions next.')]);

            return $quiz;
        });

        return redirect()->route('quizzes.edit', ['assignment' => $quiz->id]);
    }

    public function edit(Assignment $assignment): Response
    {
        $this->authorize('manage', $assignment);

        return Inertia::render('quizzes/edit', $this->props($assignment->course, $assignment));
    }

    public function update(Request $request, Assignment $assignment, SaveQuiz $save, PublishToSections $publish): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        $data = $this->validated($request, $assignment->course);

        DB::transaction(function () use ($assignment, $data, $request, $save, $publish) {
            $save->handle($assignment->course, $data, $request->user(), $assignment);
            $publish->handle($assignment, $data['targets'] ?? []);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Quiz settings saved.')]);

        return back();
    }

    public function storeQuestion(Request $request, Assignment $assignment, SaveQuestion $save): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        $save->handle($assignment, $this->question($request));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Question saved.')]);

        return back();
    }

    public function updateQuestion(Request $request, Assignment $assignment, QuizQuestion $question, SaveQuestion $save): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        abort_unless($question->assignment_id === $assignment->id && $question->superseded_at === null, 404);

        $result = $save->handle($assignment, $this->question($request), $question);

        if ($result['revised']) {
            Inertia::flash('toast', ['type' => 'warning', 'message' => __('Saved as a new version. Students who already started keep the old one; use Regrade to mark everyone against the new version.')]);
        }

        return back();
    }

    public function destroyQuestion(Assignment $assignment, QuizQuestion $question, SaveQuestion $save): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        abort_unless($question->assignment_id === $assignment->id, 404);
        $save->remove($assignment, $question);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Question deleted.')]);

        return back();
    }

    public function reveal(Assignment $assignment): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        QuizSettings::query()->where('assignment_id', $assignment->id)->update(['revealed_at' => now()]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Answers are now visible to students who submitted.')]);

        return back();
    }

    public function regrade(Request $request, Assignment $assignment, RegradeQuiz $regrade): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        $count = $regrade->handle($assignment, $request->user());
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Regraded :count attempts. Earlier scores are kept in the history.', ['count' => $count])]);

        return back();
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, Course $course): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'instructions' => ['nullable', 'string', 'max:20000'],
            'module_id' => ['nullable', Rule::in($course->modules()->pluck('id')->all())],
            'category_id' => ['nullable', Rule::in($course->gradeCategories()->pluck('id')->all())],
            'time_limit_minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
            'max_attempts' => ['required', 'integer', 'min:1', 'max:20'],
            'shuffle_questions' => ['boolean'],
            'shuffle_options' => ['boolean'],
            'reveal_mode' => ['required', Rule::enum(RevealMode::class)],
            'targets' => ['array'],
            'targets.*.section_id' => ['required', Rule::in($course->sections()->pluck('id')->all())],
            'targets.*.publish_at' => ['nullable', 'date'],
            'targets.*.due_at' => ['nullable', 'date'],
            'targets.*.closes_at' => ['nullable', 'date'],
            'targets.*.draft' => ['boolean'],
        ]);
    }

    /**
     * @return array{type: string, prompt: string, points: string|float, image_file_id?: int|null, options?: list<array{id?: int|null, label: string, is_correct?: bool}>, accepted_answers?: list<string>}
     */
    private function question(Request $request): array
    {
        /** @var array{type: string, prompt: string, points: string|float, image_file_id?: int|null, options?: list<array{id?: int|null, label: string, is_correct?: bool}>, accepted_answers?: list<string>} */
        return $request->validate([
            'type' => ['required', Rule::enum(QuestionType::class)],
            'prompt' => ['required', 'string', 'max:10000'],
            'points' => ['required', 'numeric', 'min:0', 'max:1000'],
            'image_file_id' => ['nullable', 'integer'],
            'options' => ['array', 'max:12'],
            'options.*.id' => ['nullable', 'integer'],
            'options.*.label' => ['required', 'string', 'max:2000'],
            'options.*.is_correct' => ['boolean'],
            'accepted_answers' => ['array', 'max:20'],
            'accepted_answers.*' => ['nullable', 'string', 'max:255'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function props(Course $course, ?Assignment $quiz): array
    {
        $settings = $quiz ? QuizSettings::query()->where('assignment_id', $quiz->id)->first() : null;
        $publications = $quiz?->assignmentSections()->get()->keyBy('section_id') ?? collect();

        return [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title],
            'quiz' => $quiz ? [
                'id' => $quiz->id,
                'title' => $quiz->title,
                'instructions' => $quiz->instructions,
                'maxPoints' => $quiz->max_points,
                'moduleId' => $quiz->module_id,
                'categoryId' => $quiz->category_id,
                'started' => app(SaveQuestion::class)->hasStarted($quiz),
            ] : null,
            'settings' => [
                'timeLimitMinutes' => $settings?->time_limit_minutes,
                'maxAttempts' => $settings->max_attempts ?? 1,
                'shuffleQuestions' => $settings->shuffle_questions ?? false,
                'shuffleOptions' => $settings->shuffle_options ?? false,
                'revealMode' => $settings?->reveal_mode->value ?? 'manual',
                'revealedAt' => $settings?->revealed_at?->toIso8601String(),
            ],
            'questions' => $quiz ? QuizQuestion::query()->with('options')->where('assignment_id', $quiz->id)->whereNull('superseded_at')->orderBy('position')->get()
                ->map(fn (QuizQuestion $q) => [...QuizPresenter::question($q, true), 'version' => $q->version])->values() : [],
            'sections' => $course->sections()->whereNull('archived_at')->orderBy('name')->get()->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'publication' => ($p = $publications->get($s->id)) ? [
                    'id' => $p->id, 'status' => $p->status->value,
                    'publishAt' => $p->publish_at?->toIso8601String(), 'dueAt' => $p->due_at?->toIso8601String(), 'closesAt' => $p->closes_at?->toIso8601String(),
                    'hasSubmissions' => $p->hasStudentWork(),
                ] : null,
            ])->values(),
            'modules' => $course->modules()->get()->map(fn (CourseModule $m) => ['id' => $m->id, 'title' => $m->title])->values(),
            'categories' => $course->gradeCategories()->get()->map(fn (GradeCategory $c) => ['id' => $c->id, 'name' => $c->name])->values(),
        ];
    }
}
