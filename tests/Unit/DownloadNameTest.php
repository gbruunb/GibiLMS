<?php

use App\Support\DownloadName;

test('a Thai name arrives intact, with an ASCII fallback keeping the extension', function () {
    $header = DownloadName::contentDisposition('รายงานบทที่ 1.pdf');

    expect($header)->toBe('attachment; filename="1.pdf"; filename*=UTF-8\'\''.rawurlencode('รายงานบทที่ 1.pdf'));
});

test('an all-Thai name falls back to file plus its extension', function () {
    expect(DownloadName::asciiFallback('สไลด์.pptx'))->toBe('file.pptx')
        ->and(DownloadName::asciiFallback('report final v2.pdf'))->toBe('report_final_v2.pdf')
        ->and(DownloadName::asciiFallback('.env'))->toBe('.env');
});

test('quotes and line breaks cannot break out of the header', function () {
    $header = DownloadName::contentDisposition("evil\"\r\nSet-Cookie: x=1.pdf");

    expect($header)->not->toContain("\r")
        ->not->toContain("\n")
        ->and(substr_count($header, '"'))->toBe(2);
});

test('a path is reduced to the file name', function () {
    expect(DownloadName::clean('../../etc/passwd'))->toBe('passwd')
        ->and(DownloadName::clean('C:\\Users\\a\\b.docx'))->toBe('b.docx')
        ->and(DownloadName::clean(''))->toBe('file');
});
