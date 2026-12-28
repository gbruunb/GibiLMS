import { Fragment } from 'react';

/**
 * Breaks lines only at spaces. Thai has no spaces between words, and Chrome's
 * word splitter sometimes cuts inside one ("บัน|ทึก"); CSS `word-break` has no
 * setting that fixes Thai. Thai writing puts a space between phrases, so each
 * phrase is kept whole instead. For short text: titles and questions.
 */
export function Phrases({ children }: { children: string }) {
    const parts = children.split(' ');

    return (
        <>
            {parts.map((part, i) => (
                <Fragment key={i}>
                    <span className="whitespace-nowrap">{part}</span>
                    {i < parts.length - 1 && ' '}
                </Fragment>
            ))}
        </>
    );
}
