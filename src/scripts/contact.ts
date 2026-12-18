/** Contact page: copy the email to the clipboard with brief feedback.
    The Copy button starts hidden (no script, no dead button); the address stays selectable text. */
const btn = document.getElementById('copy-email') as HTMLButtonElement | null;
const done = document.getElementById('copy-email-done');

if (btn && navigator.clipboard) btn.hidden = false;

btn?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(btn.dataset.email ?? '');
    done?.classList.remove('opacity-0');
    setTimeout(() => done?.classList.add('opacity-0'), 1500);
  } catch {
    /* clipboard unavailable — the email text is selectable as a fallback */
  }
});
