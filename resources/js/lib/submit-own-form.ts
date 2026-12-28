/**
 * Submits the form that holds the input with this id, as if its submit button
 * was pressed. Used to send a 6-digit code as soon as it is complete (UAT
 * AUTH-12). Waits a tick so the last digit is in the input first.
 */
export function submitOwnForm(inputId: string): void {
    setTimeout(() => {
        const input = document.getElementById(inputId);

        if (input instanceof HTMLInputElement) {
            input.form?.requestSubmit();
        }
    });
}

/**
 * Puts the cursor back in the code input after a wrong
 * code, once the form is no longer busy (the input is disabled while sending).
 */
export function refocusInput(inputId: string): void {
    setTimeout(() => document.getElementById(inputId)?.focus(), 50);
}
