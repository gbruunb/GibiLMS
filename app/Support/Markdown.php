<?php

namespace App\Support;

use Illuminate\Support\Str;
use League\CommonMark\Environment\EnvironmentBuilderInterface;
use League\CommonMark\Extension\CommonMark\Node\Inline\Image;
use League\CommonMark\Extension\ExtensionInterface;

/**
 * Markdown for posts and replies, rendered on the server so every page shows
 * the same safe HTML. Raw HTML is escaped and unsafe links are dropped; the
 * only extension is colour, written `[text]{.red}` (the editor's colour
 * button writes it), limited to the palette below.
 */
final class Markdown
{
    public const COLORS = ['red', 'orange', 'green', 'blue', 'purple', 'gray'];

    public static function toHtml(string $markdown): string
    {
        $html = Str::markdown($markdown, [
            'html_input' => 'escape',
            'allow_unsafe_links' => false,
            'max_nesting_level' => 10,
            // A new line in a post is a new line on screen, like a chat.
            'renderer' => ['soft_break' => "<br>\n"],
        ], [self::uploadedImagesOnly()]);

        $colors = implode('|', self::COLORS);

        // The text inside is already escaped HTML from the renderer above.
        return (string) preg_replace(
            '/\[((?:(?!\]\{).)+?)\]\{\.('.$colors.')\}/su',
            '<span class="md-color md-$2">$1</span>',
            $html,
        );
    }

    private static function uploadedImagesOnly(): ExtensionInterface
    {
        return new class implements ExtensionInterface
        {
            public function register(EnvironmentBuilderInterface $environment): void
            {
                // Before the standard image renderer (priority 0).
                $environment->addRenderer(Image::class, new UploadedImageRenderer, 10);
            }
        };
    }
}
