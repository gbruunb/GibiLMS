<?php

use Carbon\CarbonImmutable;
use Tests\Support\Classroom;

test('a due date sent with a Thai offset is stored as the same instant', function () {
    $class = Classroom::make();

    $class->run(fn () => $class->assignmentSection->update(['due_at' => '2026-12-26T23:59:00+07:00']));
    $due = $class->run(fn () => $class->assignmentSection->fresh()->due_at);

    expect($due->equalTo(CarbonImmutable::parse('2026-12-26 16:59:00', 'UTC')))->toBeTrue();
});
