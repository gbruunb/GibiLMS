<?php

namespace App\Http\Requests\Settings;

use App\Concerns\PasswordValidationRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class PasswordUpdateRequest extends FormRequest
{
    use PasswordValidationRules;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            // An account made with Google has no password yet; its first one
            // needs no current password (the page itself asked to confirm).
            'current_password' => $this->user()?->password === null ? ['prohibited'] : $this->currentPasswordRules(),
            'password' => $this->passwordRules(),
        ];
    }
}
