<?php

use App\Modules\Grading\Support\GradebookCalculator;

function item(?int $category, ?string $max, ?string $points, bool $excused = false, bool $missing = false): array
{
    return ['category_id' => $category, 'max_points' => $max, 'points' => $points, 'excused' => $excused, 'missing' => $missing];
}

test('without categories the total is points over possible points', function () {
    $result = (new GradebookCalculator)->total([], [item(null, '10', '8'), item(null, '20', '10')], false);

    expect($result['percent'])->toBe('60.00');
});

test('excused work is left out of both sides', function () {
    $result = (new GradebookCalculator)->total([], [item(null, '10', '8'), item(null, '90', null, excused: true)], true);

    expect($result['percent'])->toBe('80.00');
});

test('missing work counts as zero only when the course says so (GRD-7)', function () {
    $items = [item(null, '10', '10'), item(null, '10', null, missing: true)];

    expect((new GradebookCalculator)->total([], $items, false)['percent'])->toBe('100.00')
        ->and((new GradebookCalculator)->total([], $items, true)['percent'])->toBe('50.00');
});

test('ungraded submitted work is not counted yet', function () {
    expect((new GradebookCalculator)->total([], [item(null, '10', '5'), item(null, '10', null)], true)['percent'])->toBe('50.00');
});

test('categories are weighted', function () {
    $categories = [['id' => 1, 'weight' => '40', 'drop_lowest' => 0], ['id' => 2, 'weight' => '60', 'drop_lowest' => 0]];
    $items = [item(1, '10', '10'), item(2, '10', '5')];

    // 40% x 100 + 60% x 50 = 70
    expect((new GradebookCalculator)->total($categories, $items, false)['percent'])->toBe('70.00');
});

test('empty categories drop out and the other weights rescale', function () {
    $categories = [['id' => 1, 'weight' => '40', 'drop_lowest' => 0], ['id' => 2, 'weight' => '60', 'drop_lowest' => 0]];

    expect((new GradebookCalculator)->total($categories, [item(1, '10', '7')], false)['percent'])->toBe('70.00');
});

test('drop lowest removes the weakest scores but keeps at least one', function () {
    $categories = [['id' => 1, 'weight' => '100', 'drop_lowest' => 1]];

    expect((new GradebookCalculator)->total($categories, [item(1, '10', '2'), item(1, '10', '8'), item(1, '10', '10')], false)['percent'])->toBe('90.00')
        ->and((new GradebookCalculator)->total([['id' => 1, 'weight' => '100', 'drop_lowest' => 5]], [item(1, '10', '4')], false)['percent'])->toBe('40.00');
});

test('drop lowest compares percentages, not raw points', function () {
    $categories = [['id' => 1, 'weight' => '100', 'drop_lowest' => 1]];

    // 5/10 = 50% is lower than 15/20 = 75% even though 5 < 15 too; 9/100 = 9% is the lowest.
    expect((new GradebookCalculator)->total($categories, [item(1, '10', '5'), item(1, '20', '15'), item(1, '100', '9')], false)['percent'])->toBe('66.67');
});

test('no counted work gives no total', function () {
    expect((new GradebookCalculator)->total([], [item(null, '10', null)], false)['percent'])->toBeNull();
});

test('letter grades follow the instructor scale (GRD-6)', function () {
    $scale = [['letter' => 'A', 'min_percent' => '80'], ['letter' => 'B', 'min_percent' => '70'], ['letter' => 'F', 'min_percent' => '0']];
    $calc = new GradebookCalculator;

    expect($calc->letter('80.00', $scale))->toBe('A')
        ->and($calc->letter('79.99', $scale))->toBe('B')
        ->and($calc->letter('12.00', $scale))->toBe('F')
        ->and($calc->letter(null, $scale))->toBeNull();
});

test('missing work counted as zero is the first to be dropped', function () {
    $categories = [['id' => 1, 'weight' => '100', 'drop_lowest' => 1]];
    $items = [item(1, '10', '6'), item(1, '10', '8'), item(1, '10', null, missing: true)];

    // Counted as 0 it is the lowest and drops out: (6 + 8) / 20 = 70%.
    expect((new GradebookCalculator)->total($categories, $items, true)['percent'])->toBe('70.00')
        // Left out instead, the lowest real score (6) drops: 8 / 10 = 80%.
        ->and((new GradebookCalculator)->total($categories, $items, false)['percent'])->toBe('80.00');
});

test('excused work does not use up a dropped score', function () {
    $categories = [['id' => 1, 'weight' => '100', 'drop_lowest' => 1]];
    $items = [item(1, '10', '4'), item(1, '10', '10'), item(1, '10', null, excused: true)];

    expect((new GradebookCalculator)->total($categories, $items, true)['percent'])->toBe('100.00');
});

test('work worth no points, or with no maximum, is left out', function () {
    $items = [item(null, '10', '9'), item(null, '0', '0'), item(null, null, '5')];

    expect((new GradebookCalculator)->total([], $items, true)['percent'])->toBe('90.00');
});

test('category percents are returned alongside the total', function () {
    $categories = [['id' => 1, 'weight' => '50', 'drop_lowest' => 0], ['id' => 2, 'weight' => '50', 'drop_lowest' => 0]];
    $result = (new GradebookCalculator)->total($categories, [item(1, '10', '10')], false);

    expect($result['categories'])->toBe([1 => '100.00', 2 => null])
        ->and($result['percent'])->toBe('100.00');
});

test('a percent below every step of the scale gets no letter', function () {
    expect((new GradebookCalculator)->letter('40.00', [['letter' => 'A', 'min_percent' => '80']]))->toBeNull()
        ->and((new GradebookCalculator)->letter('90.00', []))->toBeNull();
});

test('only numbers count as numbers', function () {
    expect(GradebookCalculator::numeric('7.50'))->toBe('7.50')
        ->and(GradebookCalculator::numeric(3))->toBe('3')
        ->and(GradebookCalculator::numeric(null))->toBeNull()
        ->and(GradebookCalculator::numeric('abc'))->toBeNull()
        ->and(GradebookCalculator::numeric(2.5))->toBeNull();
});
