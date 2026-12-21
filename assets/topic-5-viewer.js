/* Shared 16:9 player for the original decks in Topics 1–6. */
(function viewer() {
  'use strict';
  const get = id => document.getElementById(id);
  const main = document.querySelector('main.container');
  const header = main.querySelector('header');
  const gallery = get('preview-container');
  const outline = main.querySelector('nav');
  const entries = [...outline.querySelectorAll('li a')];
  const count = slides.length;
  const paths = {
    list: 'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
    grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
    play: 'M6 4 20 12 6 20Z',
    next: 'm9 5 7 7-7 7',
    prev: 'm15 5-7 7 7 7',
    zoom: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6M6 10h8M10 6v8',
    reset: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6M6 10h8',
    layout: 'M3 5h18v14H3ZM7 9h10M7 12h10M7 15h6',
    blank: 'M3 7v11h11m5-2h2V4H7M3 3l18 18M8 21h8',
    enter: 'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
    exit: 'M9 3v6H3M15 3v6h6M3 15h6v6M21 15h-6v6',
    close: 'M5 5l14 14M5 19 19 5',
    arrow: 'm6 9 6 6 6-6'
  };
  const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  const control = (id, symbol, title, text = '') =>
    `<button type="button" id="${id}" title="${title}" aria-label="${title}">${icon(symbol)}${text}</button>`;

  main.classList.toggle('embedded', self !== top);
  header.insertAdjacentHTML('beforeend', `<div class="controls">
    <div class="view-controls" role="group" aria-label="Preview layout">
      ${control('list-view-btn','list','List','<span>List</span>')}
      ${control('grid-view-btn','grid','Grid','<span>Grid</span>')}
    </div>
    <select id="browse-jump" aria-label="Find a slide"></select>
    ${control('play-button','play','Play from slide 1','Present')}
  </div>`);
  document.body.insertAdjacentHTML('beforeend', `<section id="presentation-mode" class="presentation-mode" role="dialog"
    aria-modal="true" aria-label="Slide presentation" tabindex="-1" hidden>
    <div class="viewport"><div class="presentation-slide-container"></div></div>
    <section id="reader" aria-label="Slide reading view" hidden>
      <div id="reading-head">
        <strong id="reading-title"></strong>
        <span id="rotate-tip">Rotate for slides ↻</span>
        <div id="step-bar" role="group" aria-label="Projection steps" hidden>
          <span class="step-label">Step</span>
          ${control('previous-step','prev','Previous step (↑)')}
          <output id="step-count"></output>
          ${control('next-step','next','Next step (↓)')}
        </div>
      </div>
      <div id="reader-pages" tabindex="0" role="region" aria-label="Slide content"></div>
    </section>
    <div id="viewer-notice" role="status" hidden></div>
    <div class="presentation-controls">
      <div class="progress-bar"><div id="progress-fill"></div></div>
      ${control('prev-slide','prev','Previous slide (←)')}
      <label class="picker">
        <span class="counter" role="status"><span id="current-slide">1</span> / <span id="total-slides">${count}</span></span>
        <span id="page-title"></span>${icon('arrow')}
        <select id="slide-jump" aria-label="Jump to slide"></select>
      </label>
      ${control('next-slide','next','Next slide (→)')}
      <div class="tools">
        <label class="format-picker">
          <span id="view-label">Auto</span>${icon('arrow')}
          <select id="view-mode" aria-label="Display mode · 课件视图">
            <option value="auto">Auto · 自动</option>
            <option value="slide">Slide · 原图</option>
            <option value="read">Read · 重排阅读</option>
            <option value="steps">Steps · 分步投影</option>
          </select>
        </label>
        ${control('original-slide','layout','Original layout (R)')}
        ${control('zoom-slide','zoom','Zoom in (Z)')}
        ${control('blank-slide','blank','Blank screen (B)')}
        ${control('fullscreen-toggle','enter','Enter full screen (F)')}
        ${control('exit-presentation','close','Exit presentation (Esc)')}
      </div>
    </div>
    <button id="restore-slide" type="button" aria-label="Show slide again (B)" hidden>
      <span>Tap or press B to resume</span>
    </button>
    <dialog id="figure-view" aria-labelledby="figure-name">
      <div><strong id="figure-name"></strong>${control('close-figure','close','Close diagram (Esc)')}</div>
      <div id="figure-detail" tabindex="0" role="region" aria-label="Enlarged diagram · Scroll to explore"></div>
    </dialog>
  </section>`);
  const stage = get('presentation-mode');
  const viewport = stage.querySelector('.viewport');
  const canvas = stage.querySelector('.presentation-slide-container');
  const full = get('fullscreen-toggle'), zoom = get('zoom-slide'), cover = get('restore-slide');
  const toolbar = stage.querySelector('.presentation-controls');
  const list = get('list-view-btn'), grid = get('grid-view-btn');
  const jump = get('slide-jump'), browse = get('browse-jump');
  const notice = get('viewer-notice');
  const label = i => entries[i].textContent;
  let current = 0, scheduled = false, magnified = false, noticeTimer;

  const cards = slides.map((path,i) => {
    for (const picker of [browse,jump]) picker.add(new Option(`${i+1}. ${label(i)}`,i));
    const card = document.createElement('section');
    card.className = 'slide-preview';
    card.id = `slide-${i+1}`;
    const holder = document.createElement('div');
    holder.className = 'slide-frame-container';
    holder.setAttribute('aria-hidden','true');
    const button = document.createElement('button');
    button.className = 'slide-selector';
    button.setAttribute('aria-label', `Present slide ${i+1}. ${label(i)}`);
    const caption = document.createElement('span');
    caption.className = 'caption';
    caption.innerHTML = `<span class="slide-number">${String(i+1).padStart(2,'0')}</span><b></b>${icon('play')}`;
    caption.querySelector('b').textContent = label(i);
    button.append(caption);
    button.addEventListener('click', () => present(i,true));
    card.append(holder,button);
    gallery.append(card);
    entries[i].href = `#slide-${i+1}`;
    entries[i].addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      findCard(i);
    });
    return {card,holder,button};
  });

  function newFrame(i,className) {
    const frame = document.createElement('iframe');
    frame.src = slides[i];
    frame.title = `Slide ${i+1}. ${label(i)}`;
    frame.className = className;
    frame.dataset.index = i;
    frame.tabIndex = -1;
    frame.addEventListener('load', () => adapt(frame));
    return frame;
  }

  // Build a reading copy from the active local slide. Keep its original frame,
  // spacing, graphics and publisher layout intact for the Slide / R controls.
  const reader = get('reader');
  const mode = get('view-mode');
  const pages = get('reader-pages');
  const stepBar = get('step-bar');
  const figureView = get('figure-view'), detail = get('figure-detail');
  get('close-figure').onclick = () => figureView.close();
  figureView.addEventListener('close', () => {
    if (!figureView.open) detail.replaceChildren();
  });
  const initial = new URLSearchParams(location.search);
  if (['read','steps','slide'].includes(initial.get('view'))) mode.value = initial.get('view');
  let step = 0, firstStep = Math.max(0, (parseInt(initial.get('step'),10) || 1) - 1);
  let rendered = null, renderWidth = 0, renderHeight = 0;
  const portrait = matchMedia('(max-width: 820px) and (orientation: portrait)');
  const element = (tag, name, text) => {
    const item = document.createElement(tag);
    if (name) item.className = name;
    if (text) item.textContent = text;
    return item;
  };

  // Treat annotated diagrams as one unit in both Read and Steps. The enlarged
  // copy pans separately so closing it keeps the reader's place and page size.
  function figure(content, title) {
    if (!title) return content;
    const box = element('figure', 'reading-figure');
    const caption = element('figcaption');
    const enlarge = element('button', '', 'Zoom');
    enlarge.type = 'button';
    enlarge.insertAdjacentHTML('afterbegin', icon('zoom'));
    enlarge.setAttribute('aria-label', 'Zoom · ' + title);
    enlarge.setAttribute('aria-haspopup', 'dialog');
    enlarge.onclick = () => {
      get('figure-name').textContent = title;
      detail.replaceChildren(content.cloneNode(true));
      figureView.showModal();
      detail.scrollTo(0, 0);
    };
    content.onclick = () => enlarge.click();
    caption.append(element('span', '', title), enlarge);
    box.append(content, caption);
    return box;
  }

  function readingCopy(doc) {
    const blocks = [];
    const skip = 'style,script,noscript,svg,.deco-symbol,.binary-pattern,.background-text,.page-number,.slide-number,' +
      '.background-overlay,.background-gradient,.section-icon,.feature-marker,.ref-image,.icon-section,.visitor-notice';
    const heading = 'h1,h2,h3,h4,h5,h6,.title,.section-title,.card-title,.interface-name,.feature-title,.unit-name,.column-title,.main-title,.page-title,.slide-title';
    const group = '.main-points>li,.list-item,.feature-item,.example-box,.interface-item,.objective-item,.unit-item,.card,.section,.mechanism-block,.app-card,.analysis-section,.content-section,.flowchart-step';
    // Only copy text, inline emphasis and semantic structure. Absolute positioning,
    // animation and clipping rules on the source are deliberately not inherited.
    function inline(node,out) {
      if (node.nodeType===3) {
        out.append(document.createTextNode(node.data));
        return;
      }
      if (node.nodeType!==1 || node.matches(skip)) return;
      const tag=node.tagName.toLowerCase();
      if (tag==='img') {
        out.append(picture(node));
        return;
      }
      const type=node.matches('strong,b,i,em,sub,sup,br,code,mark,kbd,small') ? tag : 'span';
      const child=element(type);
      if (node.matches('.highlight,.emphasis,.carry,.carry-col')) child.className='emphasis';
      if (node.matches('.lang-en,.text-en,.en-text,.sub-text,.translation,.description-en,.english-text,.cn-text')) {
        child.className='translation';
      } else if (node.matches('p,li,div')) child.className='new-line';
      for(const n of node.childNodes)inline(n,child);
      out.append(child);
    }
    function picture(source) {
      const img=element('img',source.naturalWidth && source.naturalWidth<100?'small-image':'');
      img.alt=source.alt;
      // Reserve intrinsic dimensions synchronously so page boundaries are
      // stable before the image in the reading copy finishes decoding.
      if(source.naturalWidth && source.naturalHeight) {
        img.width=source.naturalWidth;
        img.height=source.naturalHeight;
        img.style.aspectRatio=source.naturalWidth+'/'+source.naturalHeight;
      }
      img.src=source.currentSrc || source.src;
      img.decoding='async';
      return img;
    }
    function tableCopy(source) {
      const table=element('table');
      if(source.matches('.architecture-map'))table.className='architecture';
      if(source.matches('.cycle-map,.resolution-demo'))table.className=source.className;
      for (const row of source.rows) {
        const head=row.parentElement.tagName==='THEAD';
        const where=head ? table.tHead || table.createTHead() : table.tBodies[0] || table.createTBody();
        const tr=where.insertRow();
        for (const cell of row.cells) {
          const td=element(cell.tagName.toLowerCase());
          if (cell.colSpan!==1) td.colSpan=cell.colSpan;
          if (cell.rowSpan!==1) td.rowSpan=cell.rowSpan;
          if (cell.scope)td.scope=cell.scope;
          if (cell.hasAttribute('aria-label'))td.setAttribute('aria-label',cell.getAttribute('aria-label'));
          if (cell.matches('.f-stage,.d-stage,.e-stage'))td.className=cell.className;
          for(const n of cell.childNodes)inline(n,td);
          tr.append(td);
        }
      }
      if (source.dataset.figure) return figure(table,source.dataset.figure);
      const box=element('div','reading-table');
      box.append(table);
      return box;
    }
    let sequence=0;
    function push(item,section) {
      if (!item.textContent.trim() && !item.matches('img') && !item.querySelector('img'))return;
      if (section) item.dataset.group=section;
      blocks.push(item);
    }
    function walk(node,section) {
      if (node.matches(skip) || node.hidden || node.textContent.trim()==='MiniMax Agent 制作') return;
      if (node.matches('footer,.footer') && /^\d+(?:\s*\/\s*\d+)?$/.test(node.textContent.trim()))return;
      if (node.matches('.icon,.bullet,.list-item-bullet,.step-number') && node.textContent.trim().length<=2) return;
      if (node.matches('table')) {push(tableCopy(node),section);return;}
      if (node.matches('img')) {push(figure(picture(node),node.dataset.figure),section);return;}
      if (node.matches('pre')) {push(element('pre','',node.textContent),section);return;}
      if (node.matches(group)) section=++sequence;
      const title=node.matches(heading);
      const parts=Array.from(node.children);
      const simple=parts.every(n=>n.matches('span,strong,b,em,i,sub,sup,small,code,br,mark,kbd,svg,style'));
      if (simple || (node.matches('li,p') && !node.querySelector('ul,ol,table,pre,img,h1,h2,h3,h4') && !node.matches('.main-points>li'))) {
        const tag=node.matches('h1,.main-title,.page-title,.slide-title')?'h2':title?'h3':'p';
        const item=element(tag);
        if (node.matches('li') && !node.querySelector('.list-item-bullet')) {
          item.classList.add('reading-item');
          item.dataset.marker=node.parentElement.matches('ol') ?
            (Array.from(node.parentElement.children).indexOf(node)+1)+'.' : '•';
        }
        if (node.matches('.page-subtitle,.subtitle,.item-text-en,.item-en,.feature-en,.column-subtitle,.description-en,.en-title,.feature-text-cn,.title-english,.sub-title,.en,.translation,.interface-full')) item.classList.add('translation');
        if (node.matches('.result-bits,.formula-box')) item.classList.add('formula');
        if (node.matches('.cycle-key')) item.classList.add('legend');
        for (const n of node.childNodes) inline(n,item);
        push(item,section);
        return;
      }
      let fragment=element(title?'h3':'p');
      for (const n of node.childNodes) {
        if(n.nodeType===1 && !n.matches('span,strong,b,em,i,sub,sup,small,code,br,mark,kbd')) {
          push(fragment,section);
          fragment=element('p');
          walk(n,section);
        } else inline(n,fragment);
      }
      push(fragment,section);
    }
    walk(doc.body,0);
    if (!blocks.length) return blocks;
    for(let i=0;i<blocks.length;i++){
      const item=blocks[i];
      if (item.dataset.group && blocks[i-1]?.dataset.group!==item.dataset.group)item.classList.add('reading-break');
    }
    return blocks;
  }

  function switchStep(n) {
    const total=pages.children.length;
    step=Math.min(Math.max(n,0),total-1);
    for(const [i,page] of [...pages.children].entries())page.hidden=i!==step;
    get('step-count').textContent=(step+1)+' / '+total;
    get('previous-step').disabled=step<=0;
    get('next-step').disabled=step>=total-1;
    pages.scrollTop=0;
  }
  function turnStep(delta) {
    if (reader.hidden || stepBar.hidden || step+delta<0 || step+delta>=pages.children.length) return false;
    switchStep(step+delta);
    updateAddress();
    return true;
  }
  function balanceSteps(available) {
    const heading = item => item.matches('h2,h3') ||
      (item.matches('p') && /[:：]$/.test(item.textContent.trim()));
    // Work backwards so moving a title can free up space for the prior one.
    for (const part of [...pages.children].slice(1).reverse()) {
      const prev=part.previousElementSibling;
      const short=part.offsetHeight<=available*.2 && !part.querySelector('table,img');
      // Try slightly tighter spacing, never smaller type. Measure before
      // accepting the merge so the projector still needs no scrolling.
      if (short) {
        const tail=[...part.children];
        prev.classList.add('compact');
        prev.append(...tail);
        if (prev.offsetHeight<=available) {
          part.remove();
          continue;
        }
        prev.classList.remove('compact');
        part.append(...tail);
      }
      // Keep a lone line with its context, including any preceding title.
      const last=prev.lastElementChild;
      if (!heading(last) && !(short && part.childElementCount===1 && last.matches('p'))) continue;
      const carry=[last];
      while (carry[0].previousElementSibling && heading(carry[0].previousElementSibling)) {
        carry.unshift(carry[0].previousElementSibling);
      }
      if (carry.length===prev.childElementCount) continue;
      part.prepend(...carry);
      if (part.offsetHeight>available) prev.append(...carry);
    }
  }
  // Measure text at the actual projection size. Keep short cards together and
  // carry a table header onto each new step instead of scrolling inside a cell.
  function paginate(blocks) {
    const available=pages.clientHeight-2;
    let page;
    function start() {
      page=element('section','reading-page');
      pages.append(page);
    }
    start();
    const fits=()=>page.offsetHeight<=available;
    for (let i=0;i<blocks.length;) {
      const block=blocks[i];
      let end=i+1;
      if(block.dataset.group) {
        while(end<blocks.length && blocks[end].dataset.group===block.dataset.group)end++;
      }
      if(end===i+1 && block.matches('h2,h3') && blocks[end] && !blocks[end].matches('h2,h3'))end++;
      const unit=blocks.slice(i,end);
      const used=page.childElementCount;
      page.append(...unit);
      if (fits()) {i=end;continue;}
      unit.forEach(item=>item.remove());
      if (used && page.offsetHeight>available*.38) {
        // Avoid an orphan heading at the foot of a step.
        const orphan=page.lastElementChild;
        const keep=orphan.matches('h2,h3') && used>1;
        start();
        if (keep)page.append(orphan);
        page.append(...unit);
        if (fits()) {i=end;continue;}
        unit.forEach(item=>item.remove());
      }
      for(const item of unit) {
        if (item.matches('.reading-table')) {
          const rows=Array.from(item.querySelectorAll('tbody tr'));
          rows.forEach(row=>row.remove());
          let box=item;
          page.append(box);
          for(const row of rows) {
            let tbody=box.querySelector('tbody');
            tbody.append(row);
            if(fits()) continue;
            row.remove();
            const next=box.cloneNode(true);
            next.querySelector('tbody').replaceChildren();
            if(!tbody.children.length)box.remove();
            if(page.childElementCount)start();
            box=next;
            page.append(box);
            box.querySelector('tbody').append(row);
          }
        } else {
          page.append(item);
          if(!fits() && page.childElementCount>1) {
            const prev=item.previousElementSibling;
            const keep=prev.matches('h2,h3') && page.childElementCount>2;
            start();
            if (keep) page.append(prev);
            page.append(item);
          }
        }
      }
      i=end;
    }
    balanceSteps(available);
    switchStep(step);
    updateAddress();
  }

  function readingView(frame) {
    const layout=layouts.get(frame);
    if (!layout || frame.id!=='presentation-slide' || stage.hidden) return;
    const project=layout.regions.length || frame.contentDocument.body.hasAttribute('data-project-steps');
    const auto=portrait.matches?'read':project && innerWidth>820 && innerHeight>=530?'steps':'slide';
    const view=mode.value==='auto'?auto:mode.value;
    const reading=view!=='slide';
    const width=stage.clientWidth, height=stage.clientHeight;
    if(rendered===frame && view===stage.dataset.view && width===renderWidth && height===renderHeight)return;
    if(rendered!==frame){step=firstStep;firstStep=0;}
    rendered=frame;
    renderWidth=width;
    renderHeight=height;
    const previous=pages.scrollHeight>pages.clientHeight ? pages.scrollTop/(pages.scrollHeight-pages.clientHeight) : 0;
    stage.dataset.view=view;
    get('view-label').textContent=({read:'Read',steps:'Steps',slide:'Slide'})[view];
    reader.hidden=!reading;
    viewport.inert=reading || !cover.hidden;
    reader.inert=!cover.hidden;
    viewport.setAttribute('aria-hidden',String(reading));
    pages.replaceChildren();
    stepBar.hidden=view!=='steps';
    if (!reading) return;
    const blocks=readingCopy(frame.contentDocument);
    if (!blocks.length) {
      mode.value='slide';
      readingView(frame);
      message('Use zoom to explore this diagram');
      return;
    }
    get('reading-title').textContent=label(current);
    if(view==='steps') {
      paginate(blocks);
    } else {
      const page=element('article','reading-page');
      page.append(...blocks);
      pages.append(page);
      if (previous && view==='read')pages.scrollTop=previous*(pages.scrollHeight-pages.clientHeight);
    }
  }
  function chooseMode(value) {
    mode.value=value;
    const frame=get('presentation-slide');
    const layout=layouts.get(frame);
    if (layout) {
      layout.style.disabled=false;
      // Only a new slide resets the current step. A mode change can reuse
      // the same frame and paginate() will clamp after a viewport change.
      setZoom(1);
      readingTools(frame);
    }
    updateAddress();
    stage.focus({preventScroll:true});
  }
  mode.addEventListener('change',()=>chooseMode(mode.value));
  get('previous-step').onclick=()=>turnStep(-1);
  get('next-step').onclick=()=>turnStep(1);
  let touchStart;
  pages.addEventListener('touchstart',e=>{
    const t=e.touches[0];
    touchStart=e.touches.length===1 && !e.target.closest('pre,.reading-table')?[t.clientX,t.clientY]:null;
  },{passive:true});
  pages.addEventListener('touchend',e=>{
    if (!touchStart)return;
    const dx=e.changedTouches[0].clientX-touchStart[0],dy=e.changedTouches[0].clientY-touchStart[1];
    touchStart=null;
    if (Math.abs(dx)>56 && Math.abs(dx)>Math.abs(dy)*1.5) {
      const delta=dx<0?1:-1;
      if(!turnStep(delta))show(current+delta);
    }
  },{passive:true});


  // Some older pages have a fixed-height canvas, even when translated text
  // runs past its bottom. Work on the live copy only, after fonts have loaded.
  const layouts = new WeakMap();
  const original = get('original-slide');
  function adapt(frame) {
    if (!frame.isConnected || frame.hidden || layouts.has(frame)) return;
    const doc = frame.contentDocument;
    if (!doc || doc.URL === 'about:blank' || doc.readyState !== 'complete') return;
    const body = doc.body;
    const sheet = Array.from(body.children).find(el => el.offsetWidth >= 1100 && el.offsetHeight >= 640);
    // Delayed entrances otherwise produce incorrect bounds or empty previews.
    for (const animation of doc.getAnimations?.() || []) {
      if (animation.playbackRate && Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    }
    const range = doc.createRange();
    const walker = doc.createTreeWalker(sheet || body, NodeFilter.SHOW_TEXT);
    const lines = [];
    for (let text; (text=walker.nextNode());) {
      if (!text.data.trim() || !text.parentElement.offsetHeight ||
          text.parentElement.closest('script,style,.deco-symbol,.background-text,.binary-pattern')) continue;
      lines.push(text);
    }
    function extent() {
      let height = 720;
      for (const text of lines) {
        range.selectNodeContents(text);
        const rect = range.getBoundingClientRect();
        height = Math.max(height, rect.bottom, 720-rect.top);
      }
      return height;
    }
    const style = doc.createElement('style');
    style.dataset.viewerFit = '';
    doc.head.append(style);
    // Reserve space for a handful of original fixed-position sidebars and footers.
    const overrides = [
      ['/binary_calc_slide1.html', '.slide-content main{margin-right:420px}.info-box{bottom:50%;transform:translateY(50%)}'],
      ['/topic-1-data-representation/slides/slide7.html', 'footer{bottom:-28px;left:0}'],
      ['/conversion_slide8.html', '.footer{box-sizing:border-box;position:static;flex:none}'],
      ['/text_media_slide11.html', '.footer{box-sizing:border-box;position:static;flex:none}'],
      ['/file_types_slide2.html', '.objective-item{animation-delay:0s;transform:none}'],
      ['/slide5_serial_parallel.html', '.callout-s1,.callout-p1{bottom:54px;left:140px}'],
      ['/slide3_usb_structure.html', '.content-area{margin-top:18px}.item{padding-block:8px}.item-black p,.item-black p .en{color:white}'],
      ['/ppt-3.3-data-storage/slides/slide9.html', '.text-container{justify-content:flex-start}'],
      ['/ppt-3.2-input-output-devices/slides/slide19.html', '.main-content{height:auto}'],
      ['/ppt-3.2-input-output-devices/slides/slide30.html', '.content-area,.main-content{min-height:auto}'],
      ['/ppt-6.1-automated-systems/slides/slide15.html', '.content-section{gap:14px}']
    ];
    const extra = overrides.find(([url]) => frame.src.endsWith(url))?.[1] || '';
    style.textContent = extra;
    let height = extent(), factor = 1;
    // Very tall pages already have their own scrolling handout layout.
    const handout = height > 1200 && Array.from(body.querySelectorAll('*')).some(el =>
      el.clientHeight > 120 && el.scrollHeight > el.clientHeight+300 &&
      /auto|scroll/.test(doc.defaultView.getComputedStyle(el).overflowY));
    const selector = sheet ? 'body > :nth-child('+(Array.from(body.children).indexOf(sheet)+1)+')' : '';
    for (let attempt=0; !handout && attempt<3 && height>722 && factor<1.8; attempt++) {
      factor = Math.min(1.8, factor * (height+24)/720);
      style.textContent = extra + `html{overflow:hidden}
        body{position:absolute;inset:0;margin:0;box-sizing:border-box;width:${1280*factor}px;
             height:${720*factor}px;transform-origin:0 0;transform:scale(${1/factor});overflow:hidden}` +
        (sheet ? selector+'{box-sizing:border-box;width:100%;height:100%;min-width:100%;min-height:100%;max-width:none;max-height:none}' : '');
      height = extent();
    }
    layouts.set(frame, {style, factor, lines, adjusted:extra.length>0 || factor>1});
    if (frame.id === 'presentation-slide') readingTools(frame);
  }

  // Keep long handouts readable. The viewer owns touch events and forwards
  // vertical scrolling to the slide's own scrollable region, including at 2×.
  function readingTools(frame) {
    const layout = layouts.get(frame);
    original.hidden = !layout?.adjusted;
    toolbar.classList.remove('scrollable');
    if (!layout) return;
    const source = layout.style.disabled;
    buttonState(original,source,source?'Fit content (R)':'Original layout (R)','layout');
    const doc = frame.contentDocument;
    layout.regions = [...doc.body.querySelectorAll('*')].filter(el =>
      el.clientHeight > 64 && el.scrollHeight > el.clientHeight+6 &&
      /auto|scroll|hidden/.test(doc.defaultView.getComputedStyle(el).overflowY));
    const page = !source && layout.factor>1 ? doc.body : doc.scrollingElement;
    if (page && page.scrollHeight > page.clientHeight+6) layout.regions.unshift(page);
    // Ignore decorative overflow and padding beyond the final line of text.
    const range = doc.createRange();
    layout.regions = layout.regions.filter(region => {
      const bottom = Math.min(720,region.getBoundingClientRect().bottom);
      return region.scrollTop>0 || layout.lines.some(text => {
        if (!region.contains(text)) return false;
        range.selectNodeContents(text);
        return range.getBoundingClientRect().bottom>bottom+2;
      });
    });
    toolbar.classList.toggle('scrollable',layout.regions.length>0);
    readingView(frame);
  }
  function toggleOriginal() {
    const frame = get('presentation-slide');
    const layout = layouts.get(frame);
    if (!layout?.adjusted) return;
    if (!reader.hidden) chooseMode('slide');
    layout.style.disabled = !layout.style.disabled;
    message(layout.style.disabled ? 'Original layout' : 'Fit content');
    readingTools(frame);
  }
  function scrollText(delta,x,y) {
    const frame = get('presentation-slide');
    const layout = layouts.get(frame);
    if (!layout?.regions?.length) return false;
    const box = frame.getBoundingClientRect();
    const ratio = 1280/box.width;
    const target = frame.contentDocument.elementFromPoint((x-box.x)*ratio,(y-box.y)*ratio);
    const regions = layout.regions.slice().reverse();
    const speed = delta*ratio*(layout.style.disabled ? 1 : layout.factor);
    // Prefer the pane under the pointer. Keyboard users can also reach the
    // other column of a long, independently scrolling two-column handout.
    const first = regions.find(el => target && el.contains(target));
    for (const region of new Set([first,...regions])) {
      if (!region) continue;
      const before = region.scrollTop;
      region.scrollTo({top:before+speed,behavior:'instant'});
      if (before !== region.scrollTop) return true;
    }
    return false;
  }

  function select(i) {
    entries[current].removeAttribute('aria-current');
    cards[current].card.classList.remove('active');
    current = i;
    entries[i].setAttribute('aria-current','true');
    cards[i].card.classList.add('active');
    browse.value = jump.value = String(i);
    const item = entries[i].parentElement;
    if (!outline.clientHeight) return;
    const top = item.offsetTop, bottom = top + item.offsetHeight;
    if (top < outline.scrollTop) outline.scrollTop = top;
    else if (bottom > outline.scrollTop + outline.clientHeight) outline.scrollTop = bottom - outline.clientHeight;
  }
  function updateAddress() {
    const address = new URL(location.href);
    if (stage.hidden) address.searchParams.delete('present');
    else address.searchParams.set('present', '1');
    if (stage.hidden || mode.value==='auto')address.searchParams.delete('view');
    else address.searchParams.set('view',mode.value);
    if (stage.hidden || stepBar.hidden || !step) address.searchParams.delete('step');
    else address.searchParams.set('step',step+1);
    address.hash = `slide-${current+1}`;
    if (address.href !== location.href && /^https?:$/.test(address.protocol)) {
      history.replaceState(null, '', address);
      window.frameElement?.dispatchEvent(new Event('presentationchange'));
    }
  }
  function findCard(i) {
    select(i);
    cards[i].card.scrollIntoView({block:'start'});
    updateAddress();
    layout();
  }

  // Thumbnail frames render only near the viewport. Leave the 16:9 boxes in place.
  function fit(frame,box) {
    const ratio = Math.min(box.clientWidth / 1280, box.clientHeight / 720);
    frame.style.transform = `translate(-50%, -50%) scale(${ratio})`;
  }
  function fitStage() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    const ratio = Math.min(w/1280, h/720) * scale;
    canvas.style.width = `${Math.max(w,1280*ratio)}px`;
    canvas.style.height = `${Math.max(h,720*ratio)}px`;
    fit(get('presentation-slide'), canvas);
  }
  function layout() {
    scheduled = false;
    if (!stage.hidden) { fitStage(); readingView(get('presentation-slide')); return; }
    const bounds = cards.map(({card}) => card.getBoundingClientRect());
    const topLine = header.getBoundingClientRect().bottom;
    let index = -1;
    cards.forEach(({holder},i) => {
      const {top,bottom,height} = bounds[i];
      if (bottom < -height/2 || top > innerHeight+height/2) {
        if (holder.firstChild) holder.replaceChildren();
        return;
      }
      if (index === -1 && bottom > topLine+Math.min(height,innerHeight-topLine)*0.4) index=i;
      if (!holder.firstChild) holder.append(newFrame(i,'slide-frame'));
      fit(holder.firstChild,holder);
    });
    if (index >= 0 && list.classList.contains('active') && current !== index &&
        !(innerHeight+scrollY >= document.documentElement.scrollHeight-1 && current > index)) {
      select(index);
      if (self !== top) updateAddress();
    }
  }
  function schedule() {
    if (!scheduled) requestAnimationFrame(layout);
    scheduled = true;
  }
  function setList(enabled) {
    gallery.classList.toggle('list-view',enabled);
    outline.hidden = !enabled;
    main.classList.toggle('grid',!enabled);
    for (const btn of [grid,list]) {
      const active = (btn===list) === enabled;
      btn.classList.toggle('active',active);
      btn.setAttribute('aria-pressed',String(active));
    }
    cards[current].card.scrollIntoView({block:'nearest'});
    layout();
  }
  function message(text) {
    clearTimeout(noticeTimer);
    notice.textContent = text;
    notice.hidden = false;
    noticeTimer = setTimeout(() => {notice.hidden = true;}, 3000);
  }
  function buttonState(btn,active,title,symbol) {
    btn.title = title;
    btn.setAttribute('aria-label',title);
    btn.setAttribute('aria-pressed',String(active));
    btn.innerHTML = icon(symbol);
  }
  let scale=1;
  function setZoom(value) {
    scale=value;
    magnified=value!==1;
    buttonState(zoom,magnified,magnified ? 'Zoom '+value+'× · Change zoom (+ / −) or fit (Z)' : 'Zoom in (Z)',magnified?'reset':'zoom');
    if (magnified) zoom.textContent=value+'×';
    viewport.classList.toggle('magnified',magnified);
    fitStage();
    viewport.scrollLeft = (canvas.offsetWidth-viewport.clientWidth)/2;
    viewport.scrollTop = (canvas.offsetHeight-viewport.clientHeight)/2;
    if (magnified) message(value+'× · Drag to pan');
    else notice.hidden = true;
  }
  function zoomTo(value) {
    if(!reader.hidden)chooseMode('slide');
    setZoom(value);
  }
  function blank(enabled) {
    cover.hidden = !enabled;
    toolbar.inert = enabled;
    viewport.inert = enabled || !reader.hidden;
    reader.inert = enabled;
    (enabled ? cover : stage).focus({preventScroll:true});
  }

  // Reuse neighbouring slides while projecting. A jump never loads the skipped slides.
  function show(i) {
    if (i < 0 || i >= count) return;
    if (figureView.open) figureView.close();
    select(i);
    const frames = new Map();
    for (const frame of [...canvas.children]) {
      const n = Number(frame.dataset.index);
      if (Math.abs(n-i)>1) frame.remove();
      else {
        frame.removeAttribute('id');
        frames.set(n,frame);
      }
    }
    for (const n of [i,i-1,i+1]) {
      if (n<0 || n>=count) continue;
      const frame = frames.get(n) || newFrame(n,'presentation-slide');
      frame.hidden = n !== i;
      if (!frame.isConnected) canvas.append(frame);
      if (n===i) frame.id = 'presentation-slide';
    }
    get('current-slide').textContent = i+1;
    get('page-title').textContent = label(i);
    get('prev-slide').disabled = i===0;
    get('next-slide').disabled = i===count-1;
    get('progress-fill').style.width = `${(i+1)*100/count}%`;
    setZoom(1);
    if (rendered!==get('presentation-slide')) {
      reader.hidden=true;
      stepBar.hidden=true;
      pages.replaceChildren();
      pages.scrollTop=0;
      step=0;
      stage.dataset.view='slide';
      get('view-label').textContent='Slide';
    }
    const active = get('presentation-slide');
    if (layouts.has(active)) readingTools(active);
    else {
      original.hidden = true;
      toolbar.classList.remove('scrollable');
      adapt(active);
    }
    updateAddress();
  }

  const fullscreen = () => (document.fullscreenElement || document.webkitFullscreenElement) === stage;
  const enter = stage.requestFullscreen || stage.webkitRequestFullscreen;
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  async function toggleFullscreen() {
    if (stage.hidden) return;
    try {
      if (fullscreen()) await leave.call(document);
      else if (enter && leave && document.fullscreenEnabled !== false) await enter.call(stage);
      else throw Error('Unavailable');
    } catch {
      message('Full screen unavailable · Presenting in this window');
    }
    schedule();
  }
  function updateFullscreen() {
    const on = fullscreen();
    buttonState(full,on,on?'Leave full screen (F)':'Enter full screen (F)',on?'exit':'enter');
    schedule();
  }
  function present(i,native) {
    cards.forEach(({holder}) => holder.replaceChildren());
    main.inert = true;
    document.body.classList.add('presenting');
    stage.hidden = false;
    stage.focus({preventScroll:true});
    show(i);
    if (native) toggleFullscreen();
  }
  function exit() {
    if (figureView.open) figureView.close();
    if (fullscreen()) toggleFullscreen();
    blank(false);
    stage.hidden = true;
    canvas.replaceChildren();
    rendered=null;
    pages.replaceChildren();
    document.body.classList.remove('presenting');
    main.inert = false;
    updateAddress();
    cards[current].button.focus({preventScroll:true});
    cards[current].card.scrollIntoView({block:'nearest'});
    layout();
  }

  // A swipe turns a page. At 2× the viewport instead accepts free panning.
  let drag;
  viewport.addEventListener('wheel',e => {
    if (!magnified && scrollText(e.deltaY, e.clientX, e.clientY)) e.preventDefault();
  }, {passive:false});
  viewport.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) { drag = null; return; }
    viewport.setPointerCapture(e.pointerId);
    drag = {x:e.clientX,y:e.clientY,prev:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
  });
  viewport.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!magnified) {
      if (Math.abs(e.clientY-drag.y)>Math.abs(e.clientX-drag.x)) scrollText(drag.prev-e.clientY,e.clientX,e.clientY);
      drag.prev = e.clientY;
      return;
    }
    viewport.scrollLeft = drag.left + drag.x-e.clientX;
    viewport.scrollTop = drag.top + drag.y-e.clientY;
  });
  viewport.addEventListener('pointerup',e => {
    if (!drag) return;
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    drag = null;
    if (!magnified && Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.25) show(current + (dx<0?1:-1));
  });
  viewport.addEventListener('pointercancel', () => { drag = null; });
  viewport.addEventListener('dblclick', () => zoomTo(magnified?1:2));

  document.addEventListener('fullscreenchange',updateFullscreen);
  document.addEventListener('webkitfullscreenchange',updateFullscreen);
  get('play-button').addEventListener('click', () => present(0,true));
  get('prev-slide').addEventListener('click', () => show(current-1));
  get('next-slide').addEventListener('click', () => show(current+1));
  get('exit-presentation').addEventListener('click',exit);
  original.addEventListener('click',toggleOriginal);
  zoom.addEventListener('click', () => zoomTo(scale===4?1:scale+1));
  get('blank-slide').addEventListener('click', () => blank(true));
  cover.addEventListener('click', () => blank(false));
  full.addEventListener('click',toggleFullscreen);
  grid.addEventListener('click', () => setList(false));
  list.addEventListener('click', () => setList(true));
  browse.addEventListener('change',() => findCard(Number(browse.value)));
  jump.addEventListener('change',() => {show(Number(jump.value));stage.focus({preventScroll:true});});
  document.addEventListener('keydown', e => {
    if (stage.hidden || figureView.open || e.ctrlKey || e.metaKey || e.altKey || e.target===jump || e.target===mode) return;
    const key = e.key.toLowerCase();
    if (key===' ' && e.target.tagName==='BUTTON') return;
    if (!cover.hidden) {
      if (['b','escape',' '].includes(key) && !e.repeat) blank(false);
      e.preventDefault();
      return;
    }
    if (!reader.hidden && ['arrowup','arrowdown','pageup','pagedown',' '].includes(key)) {
      const down=['arrowdown','pagedown',' '].includes(key);
      const delta=down ? 1 : -1;
      const remain=down ? pages.scrollHeight-pages.scrollTop-pages.clientHeight : pages.scrollTop;
      if (remain>2) pages.scrollBy(0,delta*(key.startsWith('arrow') ? 110 : pages.clientHeight*0.83));
      else if (!turnStep(delta) && !key.startsWith('arrow')) show(current+delta);
      e.preventDefault();
      return;
    }
    if (e.repeat && ['b','f','r','s','v','z','escape'].includes(key)) return;
    switch (key) {
      case 'arrowright': case 'n': case ' ': case 'pagedown': show(current+1); break;
      case 'arrowleft': case 'p': case 'pageup': show(current-1); break;
      case 'home': show(0); break;
      case 'end': show(count-1); break;
      case 'arrowup': case 'arrowdown': {
        const down = key==='arrowdown';
        if (toolbar.classList.contains('scrollable')) scrollText(down ? 140 : -140, innerWidth/2, innerHeight/2);
        else show(current + (down ? 1 : -1));
        break;
      }
      case 'r': toggleOriginal(); break;
      case 'b': blank(true); break;
      case 'z': zoomTo(magnified?1:2); break;
      case '+': case '=': zoomTo(Math.min(4,scale+1)); break;
      case '-': zoomTo(Math.max(1,scale-1)); break;
      case 'v': chooseMode(reader.hidden?'read':'slide'); break;
      case 's': chooseMode('steps'); break;
      case 'f': toggleFullscreen(); break;
      case 'escape': fullscreen() ? toggleFullscreen() : exit(); break;
      default: return;
    }
    e.preventDefault();
  });

  function syncLocation() {
    const match = location.hash.match(/^#slide-(\d+)$/);
    const n = match ? Math.min(count,Math.max(1,Number(match[1]))) - 1 : 0;
    if (new URLSearchParams(location.search).get('present') === '1') {
      if (stage.hidden) present(n,false);
      else show(n);
    } else {
      if (!stage.hidden) exit();
      if (match) findCard(n);
      else layout();
    }
  }
  window.addEventListener('resize',schedule);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('hashchange',syncLocation);
  select(0);
  list.classList.add('active');
  list.setAttribute('aria-pressed','true');
  grid.setAttribute('aria-pressed','false');
  syncLocation();
})();
