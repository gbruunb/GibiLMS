<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Courses\Models\Section;
use App\Modules\Institutions\Models\InstitutionMember;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * CLS-2: imports email, first_name, last_name, student_code. Accounts with a
 * verified email are enrolled at once; everyone else gets an invitation. Bad rows are skipped
 * and reported with the reason, so the instructor can fix just those.
 */
final class ImportRosterCsv
{
    private const REQUIRED = ['email'];

    public function __construct(private EnrollUser $enroll, private CreateInvitation $invite) {}

    /**
     * @return array{enrolled: int, invited: int, waiting: int, errors: list<array{row: int, reason: string}>}
     */
    public function handle(Section $section, string $csv, User $actor): array
    {
        // Keys stay the line's place in the file, so errors name the right row.
        $rows = array_filter(
            array_map(fn (string $line) => str_getcsv($line, escape: ''), preg_split('/\r\n|\n|\r/', rtrim(self::stripBom($csv))) ?: []),
            fn (array $row) => array_filter($row, fn ($v) => trim((string) $v) !== '') !== [],
        );
        $headerLine = (array_key_first($rows) ?? 0) + 1;

        $header = array_map(fn ($h) => Str::snake(Str::lower(trim((string) $h))), $rows[$headerLine - 1] ?? []);
        unset($rows[$headerLine - 1]);
        $errors = [];

        foreach (self::REQUIRED as $column) {
            if (! in_array($column, $header, true)) {
                return ['enrolled' => 0, 'invited' => 0, 'waiting' => 0, 'errors' => [['row' => $headerLine, 'reason' => (string) __('Missing column :column in the first row.', ['column' => $column])]]];
            }
        }

        $enrolled = 0;
        $invited = 0;
        $waiting = 0;
        $seen = [];

        foreach ($rows as $index => $row) {
            $line = $index + 1;
            $data = array_combine($header, array_pad(array_slice($row, 0, count($header)), count($header), ''));
            $email = Str::lower(trim((string) $data['email']));

            $reason = match (true) {
                $email === '' => (string) __('No email in this row.'),
                ! filter_var($email, FILTER_VALIDATE_EMAIL) => (string) __('Email ":email" is not valid.', ['email' => $email]),
                isset($seen[$email]) => (string) __('Email :email appears twice in the file (row :row).', ['email' => $email, 'row' => $seen[$email]]),
                mb_strlen(trim((string) ($data['student_code'] ?? ''))) > 50 => (string) __('Student code is longer than 50 characters.'),
                default => null,
            };

            if ($reason !== null) {
                $errors[] = ['row' => $line, 'reason' => $reason];

                continue;
            }

            $seen[$email] = $line;
            $studentCode = trim((string) ($data['student_code'] ?? '')) ?: null;
            $name = mb_substr(trim(trim((string) ($data['first_name'] ?? '')).' '.trim((string) ($data['last_name'] ?? ''))), 0, 255) ?: null;
            $user = User::query()->where('email', $email)->first();
            $codeTaken = ['row' => $line, 'reason' => (string) __('Student code :code already belongs to someone else here.', ['code' => (string) $studentCode])];

            // An address nobody has confirmed may belong to someone else, so that
            // account gets an invitation too, usable once the address is verified.
            if ($user === null || ! $user->hasVerifiedEmail()) {
                if ($studentCode !== null && InstitutionMember::query()->where('student_code', $studentCode)->when($user, fn ($q) => $q->where('user_id', '!=', $user?->id))->exists()) {
                    $errors[] = $codeTaken;

                    continue;
                }

                if ($this->alreadyInvited($section, $email, $studentCode, $name)) {
                    $waiting++;
                } else {
                    $this->invite->handle($email, 'student', $section, $actor->id, $studentCode, $name);
                    $invited++;
                }

                continue;
            }

            try {
                DB::transaction(fn () => $this->enroll->handle($section, $user, EnrollmentRole::Student, $studentCode));
                $enrolled++;
            } catch (UniqueConstraintViolationException) {
                $errors[] = $codeTaken;
            }
        }

        return ['enrolled' => $enrolled, 'invited' => $invited, 'waiting' => $waiting, 'errors' => $errors];
    }

    /** Importing the file again updates an open invitation instead of sending another email. */
    private function alreadyInvited(Section $section, string $email, ?string $studentCode, ?string $name): bool
    {
        $open = Invitation::query()
            ->where('section_id', $section->id)
            ->where('email', $email)
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->get();

        foreach ($open->where('role', 'student') as $invitation) {
            $invitation->update(['student_code' => $studentCode ?? $invitation->student_code, 'name' => $name ?? $invitation->name]);
        }

        return $open->isNotEmpty();
    }

    private static function stripBom(string $csv): string
    {
        return str_starts_with($csv, "\u{FEFF}") ? substr($csv, 3) : $csv;
    }
}
