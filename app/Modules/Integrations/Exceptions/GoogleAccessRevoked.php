<?php

namespace App\Modules\Integrations\Exceptions;

use RuntimeException;

/**
 * The user removed this app's access in their Google account, or never gave
 * Drive access. Existing snapshots stay readable; the user is asked to
 * reconnect next time they attach from Drive (spec cases table).
 */
final class GoogleAccessRevoked extends RuntimeException {}
