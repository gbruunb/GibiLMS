/**
 * A web address that is plain text in the editor (its link removed) must stay
 * plain after posting: the server and the Markdown parser turn a bare
 * `https://` or `www.` into a link, so write it as `https\://` or `www\.`,
 * which both read back as the same text without a link.
 */
export function escapePlainUrls(markdown: string): string {
    return markdown
        .replace(/\b(https?):\/\//gi, '$1\\://')
        .replace(/(^|[^\w.\\/])www\./gi, '$1www\\.');
}
