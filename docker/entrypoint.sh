#!/bin/sh
# Starts one GibiLMS service from the shared image.
#   web        HTTP server (default). Runs migrations first when RUN_MIGRATIONS=true.
#   worker     Queue worker for default, mail and snapshots.
#   scheduler  Laravel scheduler. Run exactly one.
#   anything else is executed as given, e.g. `php artisan tinker`.
set -e

role="${1:-web}"
export CONTAINER_ROLE="$role"

# Caches are built at start because configuration comes from runtime env vars.
php artisan optimize --ansi

case "$role" in
    web)
        if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
            php artisan migrate --force --ansi
        fi
        exec frankenphp php-server --listen :8080 --root /app/public
        ;;
    worker)
        exec php artisan queue:work --queue=default,mail,snapshots \
            --tries=3 --max-time=3600 --sleep=3 --ansi
        ;;
    scheduler)
        exec php artisan schedule:work --ansi
        ;;
    *)
        exec "$@"
        ;;
esac
