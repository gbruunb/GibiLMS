<?php

use App\Modules\Grading\Models\RubricCriterion;
use App\Modules\Grading\Models\RubricScore;
use App\Modules\Grading\Support\RubricBreakdown;

/** A criterion as it comes from the database, without saving it. */
function criterion(int $id, string $title, string $points, array $levels = []): RubricCriterion
{
    $c = new RubricCriterion(['title' => $title, 'description' => null, 'points' => $points, 'levels' => $levels, 'position' => $id]);
    $c->id = $id;

    return $c;
}

function score(int $criterionId, string $points, ?string $comment = null): RubricScore
{
    return new RubricScore(['criterion_id' => $criterionId, 'points' => $points, 'comment' => $comment]);
}

test('the breakdown lists every criterion in order with its points, maximum and comment', function () {
    $rows = RubricBreakdown::build(
        [criterion(1, 'Content', '20'), criterion(2, 'Sources', '10')],
        [1 => score(1, '15', 'Clear'), 2 => score(2, '8')],
        '23',
    );

    expect($rows)->toBe([
        // Decimals come back with two places, as they do from the database.
        ['title' => 'Content', 'description' => null, 'max' => '20.00', 'points' => '15.00', 'level' => null, 'comment' => 'Clear'],
        ['title' => 'Sources', 'description' => null, 'max' => '10.00', 'points' => '8.00', 'level' => null, 'comment' => null],
    ]);
});

test('a score matching a level carries the level name', function () {
    $levels = [['label' => 'Excellent', 'points' => 10], ['label' => 'Fair', 'points' => '5']];

    $rows = RubricBreakdown::build([criterion(1, 'Style', '10', $levels)], [1 => score(1, '5.00')], '5');

    expect($rows[0]['level'])->toBe('Fair');
});

test('a criterion nobody scored counts as zero', function () {
    $rows = RubricBreakdown::build([criterion(1, 'A', '10'), criterion(2, 'B', '10')], [1 => score(1, '7')], '7');

    expect($rows[1]['points'])->toBe('0');
});

test('no breakdown when the scores do not add up to the grade (a total typed by hand)', function () {
    expect(RubricBreakdown::build([criterion(1, 'A', '10')], [1 => score(1, '7')], '9'))->toBeNull()
        // Rounding of decimals still matches.
        ->and(RubricBreakdown::build([criterion(1, 'A', '10'), criterion(2, 'B', '10')], [1 => score(1, '3.33'), 2 => score(2, '3.34')], '6.67'))->not->toBeNull();
});

test('no breakdown without a rubric or without scores', function () {
    expect(RubricBreakdown::build([], [], '0'))->toBeNull()
        ->and(RubricBreakdown::build([criterion(1, 'A', '10')], [], '0'))->toBeNull();
});
