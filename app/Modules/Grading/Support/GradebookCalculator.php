<?php

namespace App\Modules\Grading\Support;

use BcMath\Number;

/**
 * Pure course-total maths (GRD-5, GRD-7). No database, so every formula is
 * unit tested. Points use BcMath\Number, never float (spec: numeric scores).
 *
 * Rules:
 * - excused work counts in neither numerator nor denominator;
 * - work not submitted counts as 0 only when the course turns that on (GRD-7),
 *   and only once it is past due ("missing");
 * - ungraded submitted work is left out until a grade is released;
 * - drop_lowest removes the N lowest percentages per category, keeping at least one;
 * - categories with no counted work are left out and the other weights rescale;
 * - with no categories, the total is points earned over points possible.
 */
final class GradebookCalculator
{
    /**
     * @param  array<int, array{id: int, weight: numeric-string, drop_lowest: int}>  $categories
     * @param  array<int, array{category_id: int|null, max_points: numeric-string|null, points: numeric-string|null, excused: bool, missing: bool}>  $items
     * @return array{percent: numeric-string|null, categories: array<int|string, numeric-string|null>}
     */
    public function total(array $categories, array $items, bool $countMissingAsZero): array
    {
        $counted = [];

        foreach ($items as $item) {
            if ($item['excused'] || $item['max_points'] === null || (new Number($item['max_points'])) <= new Number('0')) {
                continue;
            }

            $points = $item['points'] ?? ($item['missing'] && $countMissingAsZero ? '0' : null);

            if ($points === null) {
                continue;
            }

            $counted[] = ['category_id' => $item['category_id'], 'points' => new Number($points), 'max' => new Number($item['max_points'])];
        }

        if ($categories === []) {
            return ['percent' => $this->percent($counted), 'categories' => []];
        }

        $weightedSum = new Number('0');
        $weightUsed = new Number('0');
        $perCategory = [];

        foreach ($categories as $category) {
            $inCategory = array_values(array_filter($counted, fn ($c) => $c['category_id'] === $category['id']));
            $inCategory = $this->dropLowest($inCategory, $category['drop_lowest']);
            $percent = $this->percent($inCategory);
            $perCategory[$category['id']] = $percent;

            if ($percent !== null) {
                $weight = new Number($category['weight']);
                $weightedSum = $weightedSum + (new Number($percent)) * $weight;
                $weightUsed = $weightUsed + $weight;
            }
        }

        $total = $weightUsed > new Number('0') ? ($weightedSum / $weightUsed)->round(2)->value : null;

        return ['percent' => $total === null ? null : $this->format($total), 'categories' => $perCategory];
    }

    /**
     * Letter grade from a descending scale (GRD-6).
     *
     * @param  numeric-string|null  $percent
     * @param  array<int, array{letter: string, min_percent: numeric-string}>  $scale
     */
    public function letter(?string $percent, array $scale): ?string
    {
        if ($percent === null) {
            return null;
        }

        usort($scale, fn ($a, $b) => (new Number($b['min_percent'])) <=> (new Number($a['min_percent'])));

        foreach ($scale as $step) {
            if (new Number($percent) >= new Number($step['min_percent'])) {
                return $step['letter'];
            }
        }

        return null;
    }

    /**
     * @param  list<array{points: Number, max: Number}>  $items
     * @return list<array{points: Number, max: Number}>
     */
    private function dropLowest(array $items, int $count): array
    {
        if ($count <= 0 || count($items) <= 1) {
            return $items;
        }

        usort($items, fn ($a, $b) => ($a['points'] / $a['max']) <=> ($b['points'] / $b['max']));

        return array_slice($items, min($count, count($items) - 1));
    }

    /**
     * @param  list<array{points: Number, max: Number}>  $items
     * @return numeric-string|null
     */
    private function percent(array $items): ?string
    {
        if ($items === []) {
            return null;
        }

        $points = array_reduce($items, fn (Number $sum, $i) => $sum + $i['points'], new Number('0'));
        $max = array_reduce($items, fn (Number $sum, $i) => $sum + $i['max'], new Number('0'));

        return $this->format(($points * new Number('100') / $max)->round(2)->value);
    }

    /**
     * @return numeric-string
     */
    private function format(string $value): string
    {
        return (new Number(is_numeric($value) ? $value : '0'))->round(2)->value;
    }

    /**
     * Database values arrive as strings or null; anything not numeric is treated as absent.
     *
     * @return numeric-string|null
     */
    public static function numeric(mixed $value): ?string
    {
        if (is_int($value)) {
            return (string) $value;
        }

        return is_string($value) && is_numeric($value) ? $value : null;
    }
}
