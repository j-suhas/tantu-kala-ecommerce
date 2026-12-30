/** Contact page: copy the email address, and say how it went.
    The Copy button starts hidden (no script, no dead button); the address stays selectable text. */
const btn = document.getElementById('copy-email') as HTMLButtonElement | null;
const said = document.getElementById('copy-email-done');
const address = document.getElementById('email-address');

if (btn && navigator.clipboard) btn.hidden = false;

let t: ReturnType<typeof setTimeout>;
btn?.addEventListener('click', async () => {
  clearTimeout(t);
  try {
    await navigator.clipboard.writeText(btn.dataset.email ?? '');
    btn.textContent = said!.textContent = 'Copied';
    said!.classList.add('sr-only'); // the button shows it
    t = setTimeout(() => {
      btn.textContent = 'Copy';
      said!.textContent = '';
    }, 1500);
  } catch {
    btn.textContent = 'Copy';
    said!.classList.remove('sr-only');
    said!.textContent = 'This browser did not copy it. The address is marked, so you can copy it.';
    if (address) getSelection()?.selectAllChildren(address);
  }
});

export {};
