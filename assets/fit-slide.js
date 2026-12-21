// Keep legacy slides on their 16:9 canvas in a list, an iframe or a separate tab.
(() => {
  const slide = document.querySelector('body > .slide-container, body > .slide, body > .ppt-slide');
  if (!slide) return;
  document.documentElement.style.overflow = 'hidden';
  Object.assign(document.body.style, {
    display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center'
  });
  slide.style.flex = 'none';
  const fit = () => {
    slide.style.scale = Math.min(1, innerWidth / slide.offsetWidth, innerHeight / slide.offsetHeight);
  };
  fit();
  window.addEventListener('resize', fit);
})();
