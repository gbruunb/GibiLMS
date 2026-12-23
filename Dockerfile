# syntax=docker/dockerfile:1.7
#
# One image for every service: web, worker and scheduler differ only in their
# command (docs/to-do.md Phase 4, note N6). Build in CI, never on the VPS.
#
#   docker build -t gibilms .
#
ARG PHP_IMAGE=dunglas/frankenphp:1-php8.5-trixie
ARG NODE_IMAGE=node:22-trixie-slim

# ---------------------------------------------------------------------------
# base: PHP with the extensions the app needs (glibc, not Alpine)
# ---------------------------------------------------------------------------
FROM ${PHP_IMAGE} AS base

RUN install-php-extensions pdo_pgsql bcmath intl pcntl opcache zip \
    && apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# ---------------------------------------------------------------------------
# vendor: production Composer dependencies and the app source
# ---------------------------------------------------------------------------
FROM base AS vendor

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

COPY composer.json composer.lock ./
RUN --mount=type=cache,target=/root/.composer/cache \
    composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

COPY . .
RUN composer dump-autoload --no-dev --optimize --classmap-authoritative \
    && rm -f bootstrap/cache/packages.php bootstrap/cache/services.php \
    && php artisan package:discover --ansi

# ---------------------------------------------------------------------------
# assets: Vite build. PHP is needed here because the Wayfinder plugin runs
# `php artisan wayfinder:generate` during the build.
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS node

FROM vendor AS assets

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

# npm ci installs exactly what package-lock.json says. Scripts stay off (.npmrc).
RUN --mount=type=cache,target=/root/.npm npm ci
RUN npm run build

# ---------------------------------------------------------------------------
# runtime: no Node, no node_modules, no dev dependencies. Only PHP, vendor/
# and the built assets in public/build.
# ---------------------------------------------------------------------------
FROM base AS runtime

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    SERVER_NAME=:8080 \
    XDG_CONFIG_HOME=/config \
    XDG_DATA_HOME=/data

COPY docker/php.ini "$PHP_INI_DIR/conf.d/zz-gibilms.ini"
COPY docker/entrypoint.sh /usr/local/bin/entrypoint

COPY --from=vendor --chown=www-data:www-data /app /app
COPY --from=assets --chown=www-data:www-data /app/public/build /app/public/build

RUN chmod +x /usr/local/bin/entrypoint \
    && mkdir -p /data/caddy /config/caddy \
    && chown -R www-data:www-data /data /config /app/storage /app/bootstrap/cache

USER www-data

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD [ "$CONTAINER_ROLE" != "web" ] || curl -fsS http://127.0.0.1:8080/up > /dev/null || exit 1

ENTRYPOINT ["entrypoint"]
CMD ["web"]
