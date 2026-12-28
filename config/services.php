<?php

return [

    'file_storage' => env('FILE_STORAGE', 'local'),

    // Browser push (spec MVP). Generate with: vendor/bin/web-push generate:vapid  (or any VAPID tool)
    'webpush' => [
        'public_key' => env('WEBPUSH_PUBLIC_KEY'),
        'private_key' => env('WEBPUSH_PRIVATE_KEY'),
    ],

    // OAuth client type External: users come from many domains (spec Google section).
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI', '/auth/google/callback'),
    ],

    // R2 usage from Cloudflare's GraphQL Analytics API (token: Account Analytics Read).
    // Uploads and downloads stop at the free tier: we never pay for storage.
    'cloudflare' => [
        'account_id' => env('CLOUDFLARE_ACCOUNT_ID'),
        'api_token' => env('CLOUDFLARE_API_TOKEN'),
        'free' => [
            // Decimal GB, the smaller reading of "10 GB".
            'storage_bytes' => (int) env('R2_FREE_STORAGE_BYTES', 10_000_000_000),
            'class_a' => (int) env('R2_FREE_CLASS_A', 1_000_000),
            'class_b' => (int) env('R2_FREE_CLASS_B', 10_000_000),
        ],
        // Analytics lag a little behind real use: stop this many percent early.
        'reserve_percent' => (float) env('R2_RESERVE_PERCENT', 5),
        'cache_seconds' => (int) env('R2_USAGE_CACHE_SECONDS', 300),
    ],

    // MAIL-2: every FastUNB setting comes from the environment.
    'fastunb' => [
        'url' => env('FASTUNB_API_URL', 'https://fastunb-api.unbgbru.com/api/v1'),
        'key' => env('FASTUNB_API_KEY'),
        'timeout' => (int) env('FASTUNB_TIMEOUT', 10),
        'templates' => [
            'verify_email' => env('FASTUNB_TEMPLATE_VERIFY_EMAIL'),
            'reset_password' => env('FASTUNB_TEMPLATE_RESET_PASSWORD'),
            'course_invite' => env('FASTUNB_TEMPLATE_COURSE_INVITE'),
            'assignment_new' => env('FASTUNB_TEMPLATE_ASSIGNMENT_NEW'),
            'assignment_due' => env('FASTUNB_TEMPLATE_ASSIGNMENT_DUE'),
            'assignment_returned' => env('FASTUNB_TEMPLATE_ASSIGNMENT_RETURNED'),
            'grades_released' => env('FASTUNB_TEMPLATE_GRADES_RELEASED'),
            'daily_digest' => env('FASTUNB_TEMPLATE_DAILY_DIGEST'),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
