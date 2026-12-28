/* eslint-disable */
// @ts-nocheck: the body runs inside the page through page.evaluate, so it
// may use only the DOM; it is the audit of the former scripts/layout-audit.mjs
// moved as it was.

/**
 * The layout rules we keep breaking (CLAUDE.md, "Layout check loop"):
 *   1. field-row: form controls side by side in one grid row start at the
 *      same height, also after a long hint is added under one of them.
 *   2. page-overflow: no horizontal page scroll.
 *   3. sticky-headers: the sidebar header and the top bar end at one line.
 *   4. thai-split: no line in a heading or dialog title starts with a Thai
 *      character that cannot start a word (a word cut in two).
 *   5. clipped: nothing runs past the right edge of the screen and gets cut
 *      off (main clips overflow, so 2. alone misses it), except inside a box
 *      meant to scroll sideways, such as a tab row or a table.
 */
export function layoutAudit(): string[] {
    const problems = [];
    const describe = (el) => {
        const label =
            el.querySelector('label')?.textContent?.trim() ||
            el.textContent.trim();
        return label.replace(/\s+/g, ' ').slice(0, 40);
    };
    // Seen by a person: not the 1px native <select> Radix hides for forms.
    const visible = (el) => {
        const r = el.getBoundingClientRect();
        return (
            r.width > 4 &&
            r.height > 4 &&
            getComputedStyle(el).visibility !== 'hidden' &&
            !el.closest('[aria-hidden=true]')
        );
    };
    const CONTROL =
        'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not(.sr-only), textarea, select, button[role=combobox], [data-slot=select-trigger]';

    // 1. field-row (and the same row with a long hint added under one field,
    // which is how a rubric note or an error message breaks a row)
    const fieldRows = [];
    for (const grid of document.querySelectorAll('*')) {
        const style = getComputedStyle(grid);
        if (
            style.display !== 'grid' ||
            style.gridTemplateColumns.split(' ').length < 2
        )
            continue;
        const rows = new Map();
        for (const cell of grid.children) {
            if (!visible(cell)) continue;
            // A field: a label and a control, not a whole column of the page.
            if (
                cell.getBoundingClientRect().height > 200 ||
                !cell.querySelector('label')
            )
                continue;
            const control = [...cell.querySelectorAll(CONTROL)].find(visible);
            if (!control) continue;
            const top = Math.round(cell.getBoundingClientRect().top);
            const key =
                [...rows.keys()].find((k) => Math.abs(k - top) <= 2) ?? top;
            rows.set(key, [...(rows.get(key) ?? []), { cell, control }]);
        }
        for (const cells of rows.values())
            if (cells.length >= 2) fieldRows.push(cells);
    }
    const misaligned = (cells) => {
        const tops = cells.map(
            ({ control }) => control.getBoundingClientRect().top,
        );
        return Math.max(...tops) - Math.min(...tops) > 2
            ? tops.map(Math.round)
            : null;
    };
    for (const cells of fieldRows) {
        const names = cells.map(({ cell }) => describe(cell)).join(' | ');
        const now = misaligned(cells);
        if (now) {
            problems.push(
                `field-row: controls in one row start at different heights (${names}) tops=${now.join(',')}`,
            );
            continue;
        }
        const probe = document.createElement('p');
        probe.textContent = 'ข้อความทดสอบยาวๆ ใต้ช่องนี้ '.repeat(8);
        cells[0].cell.appendChild(probe);
        const stressed = misaligned(cells);
        probe.remove();
        if (stressed) {
            problems.push(
                `field-row (with a hint under "${describe(cells[0].cell)}"): the other fields move (${names}) tops=${stressed.join(',')}`,
            );
        }
    }

    // 2. page-overflow
    if (
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1
    ) {
        problems.push(
            `page-overflow: page scrolls sideways (${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth})`,
        );
    }

    // 3. sticky-headers
    const sidebarHeader = document.querySelector('[data-sidebar=header]');
    const topBar = document.querySelector('header.sticky');
    if (sidebarHeader && topBar && visible(sidebarHeader)) {
        const a = Math.round(sidebarHeader.getBoundingClientRect().bottom);
        const b = Math.round(topBar.getBoundingClientRect().bottom);
        if (a !== b)
            problems.push(
                `sticky-headers: sidebar header ends at ${a}, top bar at ${b}`,
            );
    }

    // 4. thai-split: a line starting with a vowel or tone mark that cannot begin a word
    // Thai vowels and tone marks that never begin a word (U+0E30-0E3A, 0E45, 0E47-0E4E).
    const cannotStart = (text) => {
        const code = text.charCodeAt(0);

        return (
            (code >= 0x0e30 && code <= 0x0e3a) ||
            code === 0x0e45 ||
            (code >= 0x0e47 && code <= 0x0e4e)
        );
    };
    for (const el of document.querySelectorAll(
        'h1, h2, h3, [role=alertdialog] h2, [role=dialog] h2',
    )) {
        if (!visible(el)) continue;
        const node = [...el.childNodes].find(
            (n) => n.nodeType === 3 && n.textContent.trim(),
        );
        if (!node) continue;
        const text = node.textContent;
        let lastTop = null;
        for (let i = 0; i < text.length; i++) {
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const top = Math.round(range.getBoundingClientRect().top);
            if (
                lastTop !== null &&
                top > lastTop + 4 &&
                cannotStart(text.slice(i))
            ) {
                problems.push(
                    `thai-split: "${text.trim().slice(0, 40)}" breaks inside a word at "${text.slice(i - 3, i + 3)}"`,
                );
                break;
            }
            lastTop = top;
        }
    }

    // 5. clipped
    const scrollsSideways = (el) => {
        for (
            let a = el.parentElement;
            a && a !== document.body;
            a = a.parentElement
        ) {
            const o = getComputedStyle(a).overflowX;
            if (o === 'auto' || o === 'scroll') return true;
        }
        return false;
    };
    const edge = document.documentElement.clientWidth;
    const clipped = new Set();
    for (const el of document.querySelectorAll('main *')) {
        if (!visible(el) || el.closest('[data-sonner-toaster]')) continue;
        const r = el.getBoundingClientRect();
        if (r.right > edge + 1 && r.left < edge && !scrollsSideways(el)) {
            // Report the outermost element that overflows, once.
            let top = el;
            while (
                top.parentElement &&
                top.parentElement.closest('main') &&
                top.parentElement.getBoundingClientRect().right > edge + 1
            )
                top = top.parentElement;
            clipped.add(top);
        }
    }
    for (const el of clipped) {
        problems.push(
            `clipped: "${describe(el)}" (${el.tagName.toLowerCase()}) runs ${Math.round(el.getBoundingClientRect().right - edge)}px past the screen`,
        );
    }

    return problems;
}
