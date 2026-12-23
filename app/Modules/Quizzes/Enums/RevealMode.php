<?php

namespace App\Modules\Quizzes\Enums;

/** When students may see the answer key (QUIZ-7). */
enum RevealMode: string
{
    case AfterSubmit = 'after_submit';
    case AfterClose = 'after_close';
    case Manual = 'manual';
}
