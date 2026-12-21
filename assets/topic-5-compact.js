// Keep the SVG in the document. Zooming changes only the diagram's own viewport.
(() => {
  const mobile = matchMedia('(max-width: 1100px) and screen');
  const diagrams = document.querySelectorAll('.image-container > svg,.image-wrapper > svg,.diagram-container > svg');
  for (const [index, svg] of diagrams.entries()) {
    const labels = [...svg.querySelectorAll('text')];
    if (!labels.length) continue;
    const box = svg.parentElement;
    const canvas = document.createElement('div');
    const zoom = document.createElement('button');
    const smallest = Math.min(...labels.map(node => parseFloat(getComputedStyle(node).fontSize)));
    const width = Math.ceil(svg.viewBox.baseVal.width * Math.max(1, 15 / smallest));
    canvas.className = 'diagram-window';
    canvas.id = box.closest('.slide-container').id + '-figure-' + index;
    zoom.type = 'button';
    zoom.className = 'diagram-toggle';
    zoom.setAttribute('aria-controls', canvas.id);
    box.classList.add('zoomable');
    box.prepend(zoom, canvas);
    canvas.append(svg);
    function setZoom(on) {
      zoom.setAttribute('aria-pressed', String(on));
      zoom.textContent = on ? 'Fit diagram · 还原' : 'Enlarge diagram · 放大';
      canvas.tabIndex = on ? 0 : -1;
      if (on) {
        svg.style.width = Math.max(width, canvas.clientWidth * 1.5) + 'px';
        canvas.setAttribute('aria-label', 'Swipe or scroll to view the diagram · 滑动查看');
        canvas.setAttribute('role', 'region');
      } else {
        svg.style.removeProperty('width');
        canvas.removeAttribute('aria-label');
        canvas.removeAttribute('role');
      }
      canvas.scrollTo(0, 0);
    }
    zoom.onclick = () => setZoom(zoom.getAttribute('aria-pressed') !== 'true');
    box.addEventListener('keydown', event => {
      if (event.key === 'Escape' && zoom.getAttribute('aria-pressed') === 'true') {
        setZoom(false);
        zoom.focus();
      }
    });
    mobile.addEventListener('change', () => setZoom(false));
    setZoom(false);
  }
})();
