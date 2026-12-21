// Only the preview server decides access. A cross-tab message asks for a fresh check.
(() => {
  'use strict';
  const gate = document.querySelector('#gate[data-kind]');
  const privatePage = document.currentScript.hasAttribute('data-private');
  const key = 'igcs0478:access';
  let channel;
  try { channel = new BroadcastChannel(key); } catch {}
  function notify() {
    if (channel) channel.postMessage('check');
    else {
      try { localStorage.setItem(key, String(Date.now())); } catch {}
    }
  }

  let active = privatePage || !!document.querySelector('.class-lock');
  let timer, revision = 0, submitting = false;
  function render(remaining, ownLogin = false) {
    clearTimeout(timer);
    if (remaining > 0) timer = setTimeout(check, Math.ceil(remaining * 1000) + 100);
    const unlocked = remaining > 0;
    if (!unlocked && (privatePage || (gate && active))) {
      // A GET returns the gate in place of the old lesson, including on history restore.
      document.documentElement.hidden = true;
      location.reload();
      return;
    }
    if (privatePage) document.documentElement.hidden = false;
    if (active === unlocked) return;
    active = unlocked;
    if (gate) {
      if (gate.dataset.kind === 'file') {
        gate.replaceWith(document.querySelector('#ready').content);
        document.querySelector('#reopen').onclick = () => location.reload();
        document.querySelector('h1').focus();
        // Never start a download in a second tab just because the user signed in elsewhere.
        if (!ownLogin) return;
      }
      // Keep the original query and fragment. The browser chooses inline PDF or download.
      location.reload();
    } else {
      window.dispatchEvent(new CustomEvent('classroom-access', {detail: unlocked}));
    }
  }

  async function check() {
    if (submitting) return;
    const id = ++revision;
    try {
      const response = await fetch('/classroom-session', {cache: 'no-store'});
      if (!response.ok) throw new Error();
      const {remaining} = await response.json();
      if (id === revision) render(remaining);
    } catch {
      if (id !== revision) return;
      if (privatePage) document.documentElement.hidden = true;
      else if (!gate) render(0);
      timer = setTimeout(check, 3000);
    }
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    const login = gate?.contains(form);
    if (!login && !form.matches('form.class-lock')) return;
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    ++revision;
    const body = new URLSearchParams(new FormData(form));
    if (login) form.reset();
    try {
      const response = await fetch(form.action, {
        method: 'POST', body, headers: {Accept: 'application/json'}, cache: 'no-store'
      });
      if (login && response.status === 403) {
        document.querySelector('#feedback').textContent = 'Incorrect password. Please try again. 密码不正确，请重试。';
        document.querySelector('#password').focus();
        return;
      }
      if (!response.ok) throw new Error();
      const {remaining} = await response.json();
      notify();
      if (login) render(remaining, true);
      else location.replace('/');
    } catch {
      if (login) document.querySelector('#feedback').textContent = 'Could not connect. 请检查本地预览并重试。';
      else form.submit();
    } finally {
      submitting = false;
    }
  });
  if (channel) channel.onmessage = check;
  addEventListener('storage', e => { if (e.key === key) check(); });
  addEventListener('focus', check);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('pagehide', e => {
    if (privatePage && e.persisted) document.documentElement.hidden = true;
  });
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  check();
})();
