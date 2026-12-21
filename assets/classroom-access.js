// A lightweight classroom prompt on GitHub Pages. Files remain publicly readable.
(() => {
  const script = document.currentScript;
  const root = new URL('../', script.src);
  if (root.pathname !== '/IGCS0478/') return; // Loopback preview has its own login.
  const key = 'igcs0478:class-until';
  const lifetime = 8 * 60 * 60 * 1000;
  const login = new URL('scripts/classroom-login.html', root);
  const gate = document.querySelector('#gate');
  const protectedPage = script.hasAttribute('data-protected');
  const promptFor = url => login.href + '#' + encodeURIComponent(url);
  function remaining() {
    try { return Math.max(0, Number(localStorage.getItem(key)) - Date.now()); }
    catch { return 0; }
  }

  if (gate) {
    let next = root;
    try {
      const url = new URL(decodeURIComponent(location.hash.slice(1)), root);
      if (url.href.startsWith(root.href) && url.pathname !== login.pathname) next = url;
    } catch {}
    document.querySelector('main > a').href = root.href;
    function open() {
      if (!next.pathname.endsWith('.html') && !next.pathname.endsWith('/')) {
        gate.replaceWith(document.querySelector('#ready').content);
        document.querySelector('#reopen').onclick = () => location.replace(next.href);
      }
      location.replace(next.href);
    }
    gate.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const input = document.querySelector('#password');
      const feedback = document.querySelector('#feedback');
      if (input.value !== 'wayne') {
        feedback.textContent = 'Incorrect password. 密码不正确，请重试。';
        input.select();
        return;
      }
      input.value = '';
      try { localStorage.setItem(key, String(Date.now() + lifetime)); }
      catch { feedback.textContent = 'Allow site storage and try again. 请允许网站存储后重试。'; return; }
      open();
    };
    if (remaining()) open();
    else {
      gate.hidden = false;
      document.querySelector('#password').focus();
    }
  }

  let timer;
  function refresh() {
    clearTimeout(timer);
    const left = remaining();
    if (left) timer = setTimeout(refresh, left + 50);
    if (protectedPage && !left) {
      document.documentElement.hidden = true;
      location.replace(promptFor(location.href));
      return;
    }
    window.dispatchEvent(new CustomEvent('classroom-access', {detail: !!left}));
  }
  if (protectedPage && !remaining()) return refresh();
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', refresh, {once:true});
  else refresh();
  addEventListener('storage', e => { if (e.key === key || !e.key) refresh(); });
  addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  addEventListener('submit', e => {
    if (!e.target.matches('.class-lock')) return;
    e.preventDefault();
    localStorage.removeItem(key);
    location.replace(root.href);
  });

  // HTML handles its own bookmarks. Prompt before following a document link
  // from a public page, keeping its normal tab target and PDF page fragment.
  function fileLink(event) {
    const link = event.target.closest('a[href]');
    if (!link || !link.href.startsWith(root.href) || remaining()) return;
    const path = link.pathname.slice(root.pathname.length);
    if (!path.startsWith('resources/') && !/\.(pdf|pptx|zip)$/i.test(path)) return;
    const original = link.href;
    link.href = promptFor(original);
    setTimeout(() => { link.href = original; }, 0);
  }
  document.addEventListener('click', fileLink, true);
  document.addEventListener('auxclick', fileLink, true);
})();
