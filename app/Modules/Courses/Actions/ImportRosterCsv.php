<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Section;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * CLS-2: imports email, first_name, last_name, student_code. Existing accounts
 * are enrolled at once; unknown emails get an invitation. Bad rows are skipped
 * and reported with the reason, so the instructor can fix just those.
 */
final class ImportRosterCsv
{
    private const REQUIRED = ['email'];

    public function __construct(private EnrollUser $enroll, private CreateInvitation $invite) {}

    /**
     * @return array{enrolled: int, invited: int, errors: list<array{row: int, reason: string}>}
     */
    public function handle(Section $section, string $csv, User $actor): array
    {
        $rows = array_values(array_filter(
            array_map(fn (string $line) => str_getcsv($line, escape: ''), preg_split('/\r\n|\n|\r/', trim(self::stripBom($csv))) ?: []),
            fn (array $row) => array_filter($row, fn ($v) => trim((string) $v) !== '') !== [],
        ));

        $header = array_map(fn ($h) => Str::snake(Str::lower(trim((string) $h))), array_shift($rows) ?? []);
        $errors = [];

        foreach (self::REQUIRED as $column) {
            if (! in_array($column, $header, true)) {
                return ['enrolled' => 0, 'invited' => 0, 'errors' => [['row' => 1, 'reason' => (string) __('Missing column :column in the first row.', ['column' => $column])]]];
            }
        }

        $enrolled = 0;
        $invited = 0;
        $seen = [];

        foreach ($rows as $index => $row) {
            $line = $index + 2;
            $data = array_combine($header, array_pad(array_slice($row, 0, count($header)), count($header), ''));
            $email = Str::lower(trim((string) $data['email']));

            $reason = match (true) {
                ! filter_var($email, FILTER_VALIDATE_EMAIL) => (string) __('Email ":email" is not valid.', ['email' => $email]),
                isset($seen[$email]) => (string) __('Email :email appears twice in the file (row :row).', ['email' => $email, 'row' => $seen[$email]]),
                default => null,
            };

            if ($reason !== null) {
                $errors[] = ['row' => $line, 'reason' => $reason];

                continue;
            }

            $seen[$email] = $line;
            $studentCode = trim((string) ($data['student_code'] ?? '')) ?: null;
            $user = User::query()->where('email', $email)->first();

            try {
                DB::transaction(function () use ($user, $section, $studentCode, $email, $actor, &$enrolled, &$invited) {
                    if ($user !== null) {
                        $this->enroll->handle($section, $user, EnrollmentRole::Student, $studentCode);
                        $enrolled++;
                    } else {
                        $this->invite->handle($email, 'student', $section, $actor->id);
                        $invited++;
                    }
                });
            } catch (UniqueConstraintViolationException) {
                $errors[] = ['row' => $line, 'reason' => (string) __('Student code :code already belongs to someone else here.', ['code' => (string) $studentCode])];
            }
        }

        return ['enrolled' => $enrolled, 'invited' => $invited, 'errors' => $errors];
    }

    private static function stripBom(string $csv): string
    {
        return str_starts_with($csv, "\u{FEFF}") ? substr($csv, 3) : $csv;
    }
}
