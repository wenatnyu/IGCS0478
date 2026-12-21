/* One on-demand embedded presentation per hub, with normal links as a fallback. */
(() => {
  'use strict';
  const panel = document.querySelector('#presentation-preview');
  if (!panel) return;
  const frame = panel.querySelector('iframe');
  const title = panel.querySelector('#preview-title');
  const status = panel.querySelector('[role="status"]');
  const fullscreen = panel.querySelector('[data-preview-fullscreen]');
  const openPage = panel.querySelector('[data-preview-open]');
  let opener;

  // Both viewers use replaceState for paging. Keep the real anchor up to date
  // for keyboard, context-menu and new-tab opens as well as ordinary clicks.
  function syncPage() {
    const current = frame.contentDocument?.location;
    if (panel.hidden || !current || current.origin !== location.origin ||
        current.pathname !== new URL(frame.src).pathname) return;
    openPage.href = current.href;
    status.textContent = '';
  }

  document.querySelectorAll('a[data-presentation]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      const card = link.closest('.topic-card');
      const name = card.querySelector('h3').textContent;
      title.textContent = name;
      frame.title = `${name} — lesson presentation`;
      status.textContent = 'Loading presentation…';
      frame.src = link.dataset.presentation;
      openPage.href = link.href;
      panel.hidden = false;
      title.focus({preventScroll: true});
      panel.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
    });
  });
  // A lesson is interactive while its thumbnail frames are still loading.
  frame.addEventListener('presentationchange', syncPage);
  openPage.addEventListener('click', syncPage);
  openPage.addEventListener('contextmenu', syncPage);
  frame.addEventListener('load', () => {
    const viewer = frame.contentDocument?.defaultView;
    viewer?.addEventListener('hashchange', syncPage);
    syncPage();
    status.textContent = '';
    if (!panel.hidden && document.activeElement === title) frame.focus({preventScroll: true});
  });
  panel.querySelector('[data-preview-close]').addEventListener('click', () => {
    panel.hidden = true;
    frame.removeAttribute('src');
    if (opener) opener.focus();
  });
  if (!document.fullscreenEnabled) fullscreen.hidden = true;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await panel.requestFullscreen();
    } catch (_) {
      status.textContent = 'Use “Open in full page” to present in this browser.';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });
})();
