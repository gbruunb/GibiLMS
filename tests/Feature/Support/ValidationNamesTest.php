<?php

use Symfony\Component\Finder\Finder;

/**
 * Every field the app validates has a readable name, so messages never show
 * a raw key like "targets.0.closes_at" (UAT-CNT-06).
 *
 * @return list<string>
 */
function validatedKeys(): array
{
    $keys = [];

    foreach (Finder::create()->files()->in(app_path())->name('*.php') as $file) {
        $code = $file->getContents();

        // The array right after ->validate( / Validator::make($x, / function rules().
        preg_match_all('/(?:->validate\(\s*|Validator::make\([^,]+,\s*|function rules\(\)[^{]*\{\s*return\s*)\[/', $code, $starts, PREG_OFFSET_CAPTURE);

        foreach ($starts[0] as [$match, $offset]) {
            $depth = 0;
            $start = $offset + strlen($match) - 1;

            for ($i = $start; $i < strlen($code); $i++) {
                $depth += $code[$i] === '[' ? 1 : ($code[$i] === ']' ? -1 : 0);

                if ($depth === 0) {
                    break;
                }
            }

            $body = substr($code, $start + 1, $i - $start - 1);

            // Top-level keys only: 'key' => at nesting depth 0 of this array.
            $level = 0;
            $buffer = '';

            for ($j = 0; $j < strlen($body); $j++) {
                $char = $body[$j];
                $level += in_array($char, ['[', '('], true) ? 1 : (in_array($char, [']', ')'], true) ? -1 : 0);
                $buffer .= $level === 0 ? $char : ' ';
            }

            preg_match_all("/'([a-z_][a-z0-9_.*]*)'\s*=>/", $buffer, $found);
            array_push($keys, ...$found[1]);
        }
    }

    return array_values(array_unique($keys));
}

test('every validated field has a Thai and an English name', function (string $locale) {
    $keys = validatedKeys();
    expect(count($keys))->toBeGreaterThan(40)->and($keys)->toContain('targets.*.closes_at');

    $names = trans('validation.attributes', [], $locale);
    $missing = array_values(array_filter($keys, fn (string $key) => ! isset($names[$key])));

    expect($missing)->toBe([]);
})->with(['th', 'en']);
