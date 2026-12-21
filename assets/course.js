(() => {
  const routes = document.querySelector('.paths');
  const names = {learn:'Lessons', revise:'Revision', practise:'Practice', teach:'Teaching materials'};
  const panel = document.querySelector('.byte');
  const bits = panel.querySelector('.bits');
  const binaryLinks = document.querySelectorAll('a[href="labs.html#binary"]');
  const toggle = document.createElement('button');
  bits.id = 'register-bits';
  panel.querySelector('.readout').id = 'register-values';
  toggle.type = 'button';
  toggle.setAttribute('aria-controls','register-bits register-values');
  toggle.setAttribute('aria-expanded','false');
  toggle.onclick = () => toggle.setAttribute('aria-expanded',panel.classList.toggle('register-open'));
  panel.querySelector('.byte-top').prepend(toggle);
  let value;
  function update(){
    const params = new URL(location).searchParams;
    const key = params.get('mode');
    const mode = Object.hasOwn(names,key) ? key : 'learn';
    const raw = params.get('byte');
    value = /^\d{1,3}$/.test(raw) && Number(raw)<256 ? Number(raw) : 65;
    // Keep return links in this tab independent of quiz and study URL parameters.
    const home = new URLSearchParams();
    if(mode!=='learn') home.set('mode',mode);
    if(value!==65) home.set('byte',value);
    try { sessionStorage.setItem('igcs0478:home',home.toString()); } catch {}
    for (const link of binaryLinks) link.href='labs.html?byte='+value+'#binary';
    paint();
    for (const button of routes.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.dataset.mode === mode);
    }
    for (const row of document.querySelectorAll('.topic')) {
      const open = row.querySelector('.open');
      open.href = open.dataset[mode];
      row.querySelector('.go').href = open.href;
      row.querySelector('.go').setAttribute('aria-label', names[mode] + ' · ' + open.dataset.name);
      row.querySelector('small').textContent = open.dataset[mode+'Label'];
    }
  }
  routes.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    const url = new URL(location);
    url.searchParams.set('mode',button.dataset.mode);
    history.pushState(null,'',url);
    update();
  });
  window.addEventListener('popstate',update);
  function paint() {
    for (const [i,bit] of Array.from(bits.children).entries()) {
      const on = Boolean(value & (128 >> i));
      bit.textContent = on ? '1' : '0';
      bit.setAttribute('aria-pressed', on);
    }
    document.getElementById('dec').textContent = value;
    toggle.textContent = '8-bit register · '+value;
    document.getElementById('hex').textContent = value.toString(16).toUpperCase().padStart(2,'0');
    document.getElementById('ascii').textContent =
      value > 127 ? 'n/a' : value === 32 ? 'SP' : value < 32 || value === 127 ? 'CTRL' : String.fromCharCode(value);
  }
  for (let i=0; i<8; i++) {
    const btn=document.createElement('button');
    btn.title = 'Bit '+ (7-i) + ' · weight ' + (128 >> i);
    btn.setAttribute('aria-label',btn.title);
    btn.onclick=()=>{
      const url = new URL(location);
      url.searchParams.set('byte',value ^ (128 >> i));
      history.replaceState(history.state,'',url);
      update();
    };
    bits.append(btn);
  }
  update();
  routes.hidden=false;
  panel.hidden=false;
})();
