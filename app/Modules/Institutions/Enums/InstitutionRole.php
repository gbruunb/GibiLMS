<?php

namespace App\Modules\Institutions\Enums;

enum InstitutionRole: string
{
    case Admin = 'admin';
    case Member = 'member';
}
