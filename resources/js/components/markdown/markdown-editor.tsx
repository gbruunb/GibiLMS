import { Mark, getMarkRange } from '@tiptap/core';
import type { Editor } from '@tiptap/core';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import Image from '@tiptap/extension-image';
import {
    Bold,
    Code,
    Eye,
    FileCode,
    Heading2,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    Palette,
    Paperclip,
    Quote,
    Strikethrough,
    Unlink,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { shortFileName } from '@/components/lms/file-name';
import { escapePlainUrls } from '@/components/markdown/plain-urls';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import { uploadErrorMessage, uploadFile } from '@/lib/upload';
import { cn } from '@/lib/utils';

/*
 * Markdown editor with two modes that both edit the same text:
 * - "Markdown": the plain syntax in a textarea.
 * - "Preview": the formatted result, editable directly (TipTap).
 * The toolbar works in both: select text, press a button, and the selection
 * gets the format (or loses it, pressed again). Colour is `[text]{.red}`,
 * rendered on the server by App\Support\Markdown with the same palette.
 */

export const MARKDOWN_COLORS = [
    'red',
    'orange',
    'green',
    'blue',
    'purple',
    'gray',
] as const;
type Color = (typeof MARKDOWN_COLORS)[number];

const COLOR_PATTERN = new RegExp(
    `^\\[((?:(?!\\]\\{).)+?)\\]\\{\\.(${MARKDOWN_COLORS.join('|')})\\}`,
);

/** The colour mark, readable and writable as `[text]{.red}`. */
const ColorText = Mark.create({
    name: 'colorText',
    addAttributes() {
        return {
            color: {
                default: 'red',
                parseHTML: (el) => el.getAttribute('data-color'),
                renderHTML: (attrs) => ({
                    'data-color': attrs.color,
                    class: `md-color md-${attrs.color}`,
                }),
            },
        };
    },
    parseHTML() {
        return [{ tag: 'span[data-color]' }];
    },
    renderHTML({ HTMLAttributes }) {
        return ['span', HTMLAttributes, 0];
    },
    markdownTokenName: 'colorText',
    markdownTokenizer: {
        name: 'colorText',
        level: 'inline',
        start: (src: string) => src.indexOf('['),
        tokenize(src, _tokens, lexer) {
            const match = COLOR_PATTERN.exec(src);

            if (!match) {
                return undefined;
            }

            return {
                type: 'colorText',
                raw: match[0],
                text: match[1],
                color: match[2],
                tokens: lexer.inlineTokens(match[1]),
            };
        },
    },
    parseMarkdown(token, helpers) {
        return helpers.applyMark(
            'colorText',
            helpers.parseInline(token.tokens ?? []),
            { color: token.color },
        );
    },
    renderMarkdown(node, helpers) {
        return `[${helpers.renderChildren(node)}]{.${node.attrs?.color ?? 'red'}}`;
    },
});

type Mode = 'syntax' | 'preview';
const MODE_KEY = 'gibilms.markdown-mode';

function storedMode(): Mode {
    try {
        return localStorage.getItem(MODE_KEY) === 'syntax'
            ? 'syntax'
            : 'preview';
    } catch {
        return 'preview';
    }
}

type Action =
    | 'bold'
    | 'italic'
    | 'strike'
    | 'heading'
    | 'bullet'
    | 'ordered'
    | 'quote'
    | 'code';

const WRAP: Partial<Record<Action, string>> = {
    bold: '**',
    italic: '_',
    strike: '~~',
    code: '`',
};
const PREFIX: Partial<Record<Action, string>> = {
    heading: '## ',
    bullet: '- ',
    ordered: '1. ',
    quote: '> ',
};

/** Applies an action to the textarea's selection; returns the new text and selection. */
function applyToText(
    text: string,
    start: number,
    end: number,
    action: Action,
): { text: string; start: number; end: number } {
    const wrap = WRAP[action];

    if (wrap) {
        const before = text.slice(0, start);
        const selected = text.slice(start, end);
        const after = text.slice(end);

        // Pressed again on wrapped text: remove the markers.
        if (before.endsWith(wrap) && after.startsWith(wrap)) {
            return {
                text:
                    before.slice(0, -wrap.length) +
                    selected +
                    after.slice(wrap.length),
                start: start - wrap.length,
                end: end - wrap.length,
            };
        }

        return {
            text: before + wrap + selected + wrap + after,
            start: start + wrap.length,
            end: end + wrap.length,
        };
    }

    const prefix = PREFIX[action] ?? '';
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    const lineEnd =
        text.indexOf('\n', end) === -1 ? text.length : text.indexOf('\n', end);
    const lines = text.slice(lineStart, lineEnd).split('\n');
    const all = lines.every((l) => l.startsWith(prefix));
    const changed = lines
        .map((l, i) =>
            all
                ? l.slice(prefix.length)
                : action === 'ordered'
                  ? `${i + 1}. ${l}`
                  : prefix + l,
        )
        .join('\n');
    const next = text.slice(0, lineStart) + changed + text.slice(lineEnd);

    return {
        text: next,
        start: lineStart,
        end: lineStart + changed.length,
    };
}

function applyToEditor(editor: Editor, action: Action): void {
    const chain = editor.chain().focus();

    ({
        bold: () => chain.toggleBold(),
        italic: () => chain.toggleItalic(),
        strike: () => chain.toggleStrike(),
        code: () => chain.toggleCode(),
        heading: () => chain.toggleHeading({ level: 2 }),
        bullet: () => chain.toggleBulletList(),
        ordered: () => chain.toggleOrderedList(),
        quote: () => chain.toggleBlockquote(),
    })
        [action]()
        .run();
}

export function MarkdownEditor({
    id,
    value,
    onChange,
    placeholder,
    invalid = false,
    minRows = 4,
    autoFocus = false,
    onSubmitShortcut,
    uploadBase,
    label,
}: {
    /** Institution root (path('')): turns on image and file upload. */
    uploadBase?: string;
    /**
     * Name read out for the writing area. A <label for> cannot name the
     * editable div, so it is set here; falls back to the placeholder.
     */
    label?: string;
    id: string;
    value: string;
    onChange: (markdown: string) => void;
    placeholder?: string;
    invalid?: boolean;
    minRows?: number;
    autoFocus?: boolean;
    /** Ctrl/Cmd + Enter. */
    onSubmitShortcut?: () => void;
}) {
    const t = useT();
    const [mode, setMode] = useState<Mode>(storedMode);
    const textarea = useRef<HTMLTextAreaElement>(null);
    // The text the editor last produced, so outside changes (a reset) reload it.
    const lastFromEditor = useRef(value);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                underline: false,
                heading: { levels: [1, 2, 3] },
                link: { openOnClick: false, autolink: true },
            }),
            Markdown,
            ColorText,
            Image.configure({ HTMLAttributes: { class: 'md-image' } }),
            Placeholder.configure({ placeholder: placeholder ?? '' }),
        ],
        content: value,
        contentType: 'markdown',
        autofocus: autoFocus && mode === 'preview' ? 'end' : false,
        editorProps: {
            attributes: {
                id: mode === 'preview' ? id : `${id}-preview`,
                class: 'markdown min-h-full outline-none',
                'aria-multiline': 'true',
                'aria-label': label ?? placeholder ?? '',
            },
            handleKeyDown: (_view, event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    onSubmitShortcut?.();

                    return true;
                }

                return false;
            },
        },
        onCreate: ({ editor: e }) => keepPlainUrlsPlain(e),
        onUpdate: ({ editor: e }) => {
            const markdown = e.getMarkdown();
            lastFromEditor.current = markdown;
            onChange(markdown);
        },
    });

    const active = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            bold: e?.isActive('bold') ?? false,
            italic: e?.isActive('italic') ?? false,
            strike: e?.isActive('strike') ?? false,
            code: e?.isActive('code') ?? false,
            heading: e?.isActive('heading') ?? false,
            bullet: e?.isActive('bulletList') ?? false,
            ordered: e?.isActive('orderedList') ?? false,
            quote: e?.isActive('blockquote') ?? false,
            link: e ? (linkAtCursor(e)?.href ?? null) : null,
            color:
                (e?.getAttributes('colorText').color as Color | undefined) ??
                null,
        }),
    });

    // Text changed outside the editor (typed in Markdown mode, or cleared after
    // posting): load it into the preview.
    useEffect(() => {
        if (editor && value !== lastFromEditor.current) {
            lastFromEditor.current = value;
            editor.commands.setContent(value, {
                contentType: 'markdown',
                emitUpdate: false,
            });
        }
    }, [editor, value]);

    const switchMode = (next: Mode) => {
        setMode(next);

        try {
            localStorage.setItem(MODE_KEY, next);
        } catch {
            // The choice just is not remembered.
        }

        requestAnimationFrame(() => {
            if (next === 'preview') {
                editor?.commands.focus('end');
            } else {
                textarea.current?.focus();
            }
        });
    };

    const run = (action: Action) => {
        if (mode === 'preview' && editor) {
            applyToEditor(editor, action);

            return;
        }

        const el = textarea.current;

        if (!el) {
            return;
        }

        const next = applyToText(
            value,
            el.selectionStart,
            el.selectionEnd,
            action,
        );
        onChange(next.text);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(next.start, next.end);
        });
    };

    const wrapSelection = (before: string, after: string, fallback: string) => {
        const el = textarea.current;

        if (!el) {
            return;
        }

        const selected =
            value.slice(el.selectionStart, el.selectionEnd) || fallback;
        const start = el.selectionStart + before.length;
        onChange(
            value.slice(0, el.selectionStart) +
                before +
                selected +
                after +
                value.slice(el.selectionEnd),
        );
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start, start + selected.length);
        });
    };

    const setColor = (color: Color | null) => {
        if (mode === 'preview' && editor) {
            const chain = editor.chain().focus();
            (color
                ? chain.setMark('colorText', { color })
                : chain.unsetMark('colorText')
            ).run();

            return;
        }

        if (color) {
            wrapSelection('[', `]{.${color}}`, t('text'));
        }
    };

    const setLink = (href: string) => {
        const url = /^https?:\/\//i.test(href) ? href : `https://${href}`;

        if (mode === 'preview' && editor) {
            const current = linkAtCursor(editor);

            if (current) {
                // A link typed as its own address (autolinked) keeps showing it.
                const showsAddress =
                    editor.state.doc.textBetween(current.from, current.to) ===
                        current.href.replace(/^https?:\/\//i, '') ||
                    editor.state.doc.textBetween(current.from, current.to) ===
                        current.href;
                const chain = editor.chain().focus();

                if (showsAddress) {
                    chain.insertContentAt(
                        { from: current.from, to: current.to },
                        {
                            type: 'text',
                            text: href,
                            marks: [{ type: 'link', attrs: { href: url } }],
                        },
                    );
                } else {
                    chain
                        .setTextSelection({
                            from: current.from,
                            to: current.to,
                        })
                        .setLink({ href: url });
                }

                chain.run();

                return;
            }

            if (editor.state.selection.empty) {
                editor
                    .chain()
                    .focus()
                    .insertContent({
                        type: 'text',
                        text: href,
                        marks: [{ type: 'link', attrs: { href: url } }],
                    })
                    .run();
            } else {
                editor.chain().focus().setLink({ href: url }).run();
            }

            return;
        }

        wrapSelection('[', `](${url})`, href);
    };

    const removeLink = () => {
        const current = editor ? linkAtCursor(editor) : null;

        if (editor && current) {
            editor
                .chain()
                .focus()
                .setTextSelection({ from: current.from, to: current.to })
                .unsetLink()
                .setTextSelection(current.to)
                .run();
        }
    };

    const [uploading, setUploading] = useState<{
        name: string;
        percent: number;
    } | null>(null);
    const imageInput = useRef<HTMLInputElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);

    const insertMarkdown = (markdown: string) => {
        if (mode === 'preview' && editor) {
            editor
                .chain()
                .focus()
                .insertContent(markdown, { contentType: 'markdown' })
                .run();

            return;
        }

        const el = textarea.current;
        const at = el ? el.selectionEnd : value.length;
        const before = value.slice(0, at);
        const glue = before === '' || before.endsWith('\n') ? '' : '\n';
        const text = `${glue}${markdown}\n`;
        onChange(before + text + value.slice(at));
        requestAnimationFrame(() => {
            el?.focus();
            el?.setSelectionRange(at + text.length, at + text.length);
        });
    };

    const upload = async (files: FileList | null, asImage: boolean) => {
        if (!files || !uploadBase) {
            return;
        }

        for (const file of Array.from(files)) {
            setUploading({ name: file.name, percent: 0 });

            try {
                const done = await uploadFile(uploadBase, file, (fraction) =>
                    setUploading({
                        name: file.name,
                        percent: Math.round(fraction * 100),
                    }),
                );
                const url = `${uploadBase}/files/${done.id}`;
                const label = done.name.replace(/[[\]]/g, '');
                insertMarkdown(
                    asImage ? `![${label}](${url})` : `[${label}](${url})`,
                );
            } catch (e) {
                notify.error(uploadErrorMessage(e, t));
            }
        }

        setUploading(null);
    };

    const tools: {
        action: Action;
        icon: LucideIcon;
        label: string;
        key?: string;
    }[] = [
        { action: 'bold', icon: Bold, label: t('Bold'), key: 'B' },
        { action: 'italic', icon: Italic, label: t('Italic'), key: 'I' },
        { action: 'strike', icon: Strikethrough, label: t('Strikethrough') },
        { action: 'heading', icon: Heading2, label: t('Heading') },
        { action: 'bullet', icon: List, label: t('Bulleted list') },
        { action: 'ordered', icon: ListOrdered, label: t('Numbered list') },
        { action: 'quote', icon: Quote, label: t('Quote') },
        { action: 'code', icon: Code, label: t('Code') },
    ];

    return (
        <div
            className={cn(
                'overflow-hidden rounded-lg border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-ring/25',
                invalid &&
                    'border-destructive ring-[3px] ring-destructive/15 focus-within:border-destructive',
            )}
        >
            {/* One row: the buttons scroll sideways on a phone, the mode switch stays at the end. */}
            <div className="flex items-center gap-1 border-b bg-surface px-1.5 py-1">
                <div
                    role="toolbar"
                    aria-label={t('Formatting')}
                    className="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-0.5 overflow-x-auto [&>*]:shrink-0"
                >
                    {tools.map(({ action, icon: Icon, label, key }) => (
                        <Button
                            key={action}
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title={key ? `${label} (Ctrl/⌘ + ${key})` : label}
                            aria-label={label}
                            aria-pressed={
                                mode === 'preview'
                                    ? active?.[action]
                                    : undefined
                            }
                            className={cn(
                                mode === 'preview' &&
                                    active?.[action] &&
                                    'bg-primary-soft text-primary-soft-foreground',
                            )}
                            // Keep the selection in the editor or textarea.
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => run(action)}
                        >
                            <Icon aria-hidden="true" className="size-4" />
                        </Button>
                    ))}
                    <LinkButton
                        onSave={setLink}
                        onRemove={removeLink}
                        current={
                            mode === 'preview' ? (active?.link ?? null) : null
                        }
                    />
                    <ColorButton
                        current={
                            mode === 'preview' ? (active?.color ?? null) : null
                        }
                        onPick={setColor}
                        canClear={mode === 'preview'}
                    />
                    {uploadBase && (
                        <>
                            <span
                                aria-hidden="true"
                                className="mx-0.5 h-5 w-px bg-border"
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title={t('Add image')}
                                aria-label={t('Add image')}
                                disabled={uploading !== null}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => imageInput.current?.click()}
                            >
                                <ImagePlus
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title={t('Attach file')}
                                aria-label={t('Attach file')}
                                disabled={uploading !== null}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => fileInput.current?.click()}
                            >
                                <Paperclip
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </Button>
                            <input
                                ref={imageInput}
                                type="file"
                                accept="image/*"
                                multiple
                                className="sr-only"
                                tabIndex={-1}
                                aria-hidden="true"
                                onChange={(e) => {
                                    void upload(e.target.files, true);
                                    e.target.value = '';
                                }}
                            />
                            <input
                                ref={fileInput}
                                type="file"
                                multiple
                                className="sr-only"
                                tabIndex={-1}
                                aria-hidden="true"
                                onChange={(e) => {
                                    void upload(e.target.files, false);
                                    e.target.value = '';
                                }}
                            />
                        </>
                    )}
                </div>
                <div
                    role="radiogroup"
                    aria-label={t('Editor mode')}
                    className="ml-auto flex shrink-0 rounded-md bg-secondary p-0.5"
                >
                    {(
                        [
                            ['preview', Eye, t('Preview')],
                            ['syntax', FileCode, t('Markdown')],
                        ] as const
                    ).map(([m, Icon, label]) => (
                        <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={mode === m}
                            onClick={() => switchMode(m)}
                            className={cn(
                                'inline-flex h-7 items-center gap-1.5 rounded px-2 text-xs font-medium transition-colors',
                                mode === m
                                    ? 'bg-card text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Icon aria-hidden="true" className="size-3.5" />
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {mode === 'syntax' ? (
                <Textarea
                    ref={textarea}
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => {
                        const mod = e.metaKey || e.ctrlKey;

                        if (mod && e.key === 'Enter') {
                            e.preventDefault();
                            onSubmitShortcut?.();
                        } else if (mod && (e.key === 'b' || e.key === 'i')) {
                            e.preventDefault();
                            run(e.key === 'b' ? 'bold' : 'italic');
                        }
                    }}
                    placeholder={placeholder}
                    rows={minRows}
                    autoFocus={autoFocus}
                    aria-invalid={invalid || undefined}
                    className="rounded-none border-0 font-mono text-sm shadow-none focus-visible:ring-0"
                />
            ) : (
                <EditorContent
                    editor={editor}
                    className="cursor-text px-3 py-2.5 text-sm"
                    style={{ minHeight: `${minRows * 1.7 + 1.25}rem` }}
                    onClick={() => editor?.commands.focus()}
                />
            )}
            {/* Only shown while a file uploads: the toolbar explains itself. */}
            {uploading && (
                <p
                    className="border-t px-3 py-1.5 text-xs text-muted-foreground"
                    aria-live="polite"
                >
                    {t('Uploading :name (:percent%)', {
                        name: shortFileName(uploading.name),
                        percent: uploading.percent,
                    })}
                </p>
            )}
        </div>
    );
}

/**
 * A web address that is plain text in the editor (its link removed) must stay
 * plain after posting: the server and the Markdown parser turn a bare
 * `https://` or `www.` into a link, so write it as `https\://` or `www\.`,
 * which both read back as the same text without a link.
 */
function keepPlainUrlsPlain(editor: Editor) {
    const manager = editor.markdown as
        | {
              encodeTextForMarkdown: (
                  text: string,
                  node: { marks?: Array<string | { type: string }> },
                  parent?: { type?: string },
              ) => string;
          }
        | undefined;

    if (!manager) {
        return;
    }

    const encode = manager.encodeTextForMarkdown.bind(manager);
    manager.encodeTextForMarkdown = (text, node, parent) => {
        const encoded = encode(text, node, parent);
        const marks = (node.marks ?? []).map((m) =>
            typeof m === 'string' ? m : m.type,
        );

        // Text inside a link or code is not linked again by the parsers.
        if (
            marks.includes('link') ||
            marks.includes('code') ||
            parent?.type === 'codeBlock'
        ) {
            return encoded;
        }

        return escapePlainUrls(encoded);
    };
}

/** The link the cursor is in (or right after), with its whole range. */
function linkAtCursor(
    editor: Editor,
): { href: string; from: number; to: number } | null {
    const type = editor.schema.marks.link;

    if (!type) {
        return null;
    }

    const range = getMarkRange(editor.state.selection.$from, type);

    if (!range) {
        return null;
    }

    const href = editor.state.doc
        .nodeAt(range.from)
        ?.marks.find((m) => m.type === type)?.attrs.href as string | undefined;

    return href ? { href, ...range } : null;
}

function LinkButton({
    onSave,
    onRemove,
    current,
}: {
    onSave: (href: string) => void;
    onRemove: () => void;
    current: string | null;
}) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const [href, setHref] = useState('');
    const unchanged = current !== null && href.trim() === current;

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                // Editing a link starts from its address.
                if (next) {
                    setHref(current ?? '');
                }

                setOpen(next);
            }}
        >
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    title={t('Link')}
                    aria-label={t('Link')}
                    className={cn(
                        current !== null &&
                            'bg-primary-soft text-primary-soft-foreground',
                    )}
                    onMouseDown={(e) => e.preventDefault()}
                >
                    <Link2 aria-hidden="true" className="size-4" />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-3">
                <form
                    className="grid gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();

                        if (href.trim() && !unchanged) {
                            onSave(href.trim());
                            setOpen(false);
                        }
                    }}
                >
                    <label htmlFor="md-link" className="text-sm font-medium">
                        {t('Link address')}
                    </label>
                    <Input
                        id="md-link"
                        value={href}
                        onChange={(e) => setHref(e.target.value)}
                        placeholder="https://"
                        autoFocus
                    />
                    {current === null ? (
                        <Button type="submit" size="sm" disabled={!href.trim()}>
                            {t('Add link')}
                        </Button>
                    ) : (
                        <div className="grid grid-cols-2 gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:bg-destructive-soft hover:text-destructive"
                                onClick={() => {
                                    onRemove();
                                    setOpen(false);
                                }}
                            >
                                <Unlink aria-hidden="true" />
                                {t('Remove link')}
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={!href.trim() || unchanged}
                            >
                                {t('Save link')}
                            </Button>
                        </div>
                    )}
                </form>
            </PopoverContent>
        </Popover>
    );
}

function ColorButton({
    current,
    onPick,
    canClear,
}: {
    current: Color | null;
    onPick: (color: Color | null) => void;
    canClear: boolean;
}) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const names: Record<Color, string> = {
        red: t('Red'),
        orange: t('Orange'),
        green: t('Green'),
        blue: t('Blue'),
        purple: t('Purple'),
        gray: t('Gray'),
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    title={t('Text colour')}
                    aria-label={t('Text colour')}
                    onMouseDown={(e) => e.preventDefault()}
                >
                    <Palette
                        aria-hidden="true"
                        className={cn('size-4', current && `md-${current}`)}
                    />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-auto p-2"
                onOpenAutoFocus={(e) => e.preventDefault()}
            >
                <div className="grid grid-cols-3 gap-1">
                    {MARKDOWN_COLORS.map((c) => (
                        <button
                            key={c}
                            type="button"
                            aria-pressed={current === c}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                                onPick(c);
                                setOpen(false);
                            }}
                            className={cn(
                                'flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-semibold hover:bg-secondary',
                                `md-${c}`,
                                current === c && 'bg-secondary',
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className="size-3 rounded-full bg-current"
                            />
                            {names[c]}
                        </button>
                    ))}
                </div>
                {canClear && current && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-1 w-full"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                            onPick(null);
                            setOpen(false);
                        }}
                    >
                        {t('No colour')}
                    </Button>
                )}
            </PopoverContent>
        </Popover>
    );
}
