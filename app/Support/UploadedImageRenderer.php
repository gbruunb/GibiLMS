<?php

namespace App\Support;

use League\CommonMark\Extension\CommonMark\Node\Inline\Image;
use League\CommonMark\Node\Node;
use League\CommonMark\Renderer\ChildNodeRendererInterface;
use League\CommonMark\Renderer\NodeRendererInterface;

/**
 * Images only from files uploaded here (no tracking pixels or hotlinks); any
 * other image becomes its description. Decided while rendering, so no way of
 * writing the image gets around it.
 */
final class UploadedImageRenderer implements NodeRendererInterface
{
    public function render(Node $node, ChildNodeRendererInterface $childRenderer): string
    {
        Image::assertInstanceOf($node);
        /** @var Image $node */
        $alt = e(html_entity_decode(strip_tags($childRenderer->renderNodes($node->children())), ENT_QUOTES | ENT_HTML5));
        $url = $node->getUrl();
        $app = rtrim((string) config('app.url'), '/');
        $path = str_starts_with($url, "{$app}/") ? substr($url, strlen($app)) : $url;

        if (preg_match('#\A/u/[a-z0-9-]+/files/\d+\z#', $path) !== 1) {
            return $alt;
        }

        return '<a href="'.e($url).'" target="_blank" rel="noopener"><img src="'.e($url).'" alt="'.$alt.'" loading="lazy" class="md-image"></a>';
    }
}
