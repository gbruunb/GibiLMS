import type { SVGProps } from 'react';

/**
 * The GibiLMS mark: the mortarboard of public/favicon.svg without its blue
 * tile, drawn in currentColor so it sits on the blue logo tile (white) or on
 * a light page (text-primary). Keep the two in step.
 */
export default function AppLogoIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            aria-hidden="true"
            viewBox="4 1.75 56 56"
            fill="currentColor"
            {...props}
        >
            <path d="M32 10 58 22 32 34 6 22Z" />
            <path d="M15 30.5V41l17 8.5L49 41V30.5L32 38.5Z" />
            <path d="M54.5 24v12" stroke="currentColor" strokeWidth="4" />
            <path d="M51.5 35h6v8h-6z" />
        </svg>
    );
}
