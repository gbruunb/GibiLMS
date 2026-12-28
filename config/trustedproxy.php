<?php

return [

    /*
     * HTTPS ends at the proxy in front of the app (Dokploy's Traefik), which
     * says so in X-Forwarded-* headers. Without trusting it the app builds
     * http:// links and sees every visitor as the proxy's address.
     *
     * Only private networks are trusted: the containers are not published to
     * the internet. Comma-separated addresses or ranges narrow it further.
     */
    'proxies' => env('TRUSTED_PROXIES', 'private_ranges'),

];
