'use strict';
(() => {
 const filter=document.getElementById('chapter-filter');
 if(filter){
  const chapters=[...document.querySelectorAll('.library-chapter')];
  function syncChapter(){
   const chapter=chapters.find(el=>'#'+el.id===location.hash);
   filter.value=chapter ? chapter.dataset.chapter : 'all';
   for(const el of chapters) el.hidden=!!chapter && el!==chapter;
   return chapter;
  }
  filter.addEventListener('change',()=>{
   const hash=filter.value==='all'?'':'#chapter-'+filter.value;
   if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);
   syncChapter();
  });
  window.addEventListener('hashchange',()=>syncChapter()?.scrollIntoView());
  window.addEventListener('pageshow',syncChapter);
  syncChapter();
 }
 const toggle=document.getElementById('presentation-toggle');
 if(toggle){
  const byId = id => document.getElementById(id);
  const slides = [...document.querySelectorAll('#lesson-slides .lesson-step')];
  const controls = byId('slide-controls');
  const stage = byId('lesson-slides');
  const prev = byId('slide-prev');
  const next = byId('slide-next');
  const jump = byId('slide-jump');
  const answerButton = byId('slide-answer');
  const fullButton = byId('slide-fullscreen');
  const guide = byId('shortcut-guide');
  const curtain = byId('blank-screen');
  const notice = byId('presentation-notice');
  const urlIndex = () => Number(location.hash.match(/^#step-(\d+)$/)?.[1] || 1) - 1;
  const clamp = i => Math.max(0, Math.min(slides.length-1, i));
  let active = clamp(urlIndex());
  let present = new URLSearchParams(location.search).get('present') === '1';
  let focusMode = false;

  const answers = slides.map((slide, i) => {
    const answer = slide.querySelector('.question-box details');
    answer.id = 'slide-answer-' + (i + 1);
    answer.addEventListener('toggle', () => {
      if (present && active === i) {
        syncAnswer();
        fitSlide();
      }
    });
    const table = slide.querySelector('.table-wrap');
    const code = slide.querySelector('pre');
    const visual = slide.querySelector('.lesson-visual');
    slide.dataset.example = visual ? (table ? 'gate' : 'image') :
      code ? (table ? 'trace' : 'code') : table ? 'table' : 'text';
    if (table && table.querySelectorAll('tr').length >= 7) slide.classList.add('long-table');
    const start = document.createElement('button');
    start.className = 'present-from';
    start.type = 'button';
    start.dataset.icon = 'slides';
    start.textContent = 'Present';
    start.setAttribute('aria-label', 'Start presentation from slide ' + (i + 1));
    start.addEventListener('click', () => setPresent(true, i));
    slide.querySelector('.eyebrow').append(start);
    jump.add(new Option(`${i+1}. ${slide.querySelector('h2').textContent}`, i));
    return answer;
  });

  // Preserve a readable lower bound. Narrow phones and short embeds scroll naturally.
  function fitSlide() {
    if (!present) return;
    const slide = slides[active];
    const available = window.innerHeight - controls.offsetHeight;
    stage.style.setProperty('--stage-height', Math.max(0, available) + 'px');
    slide.style.removeProperty('--type');
    if (window.innerWidth < 720 || available < 370 || slide.querySelector('.teacher[open]')) return;
    let size = parseFloat(getComputedStyle(slide).fontSize);
    const min = available < 480 ? 16 : 17;
    while (size > min && slide.offsetHeight > available + 1) {
      size = Math.max(min, Math.floor(size - 1));
      slide.style.setProperty('--type', size + 'px');
    }
  }
  new ResizeObserver(fitSlide).observe(controls);
  window.addEventListener('resize', fitSlide);

  function syncAnswer() {
    const answer = answers[active];
    answerButton.textContent = answer.open ? 'Hide answer' : 'Show answer';
    answerButton.setAttribute('aria-expanded', String(answer.open));
    answerButton.setAttribute('aria-controls', answer.id);
  }

  const full = () => Boolean(document.fullscreenElement) || focusMode;
  function syncFullscreen() {
    document.body.classList.toggle('fullscreen-lesson', full());
    const label = focusMode ? 'Exit focus' : full() ? 'Exit full screen' : 'Full screen';
    fullButton.querySelector('span').textContent = label;
    fullButton.setAttribute('aria-label', label);
    fullButton.setAttribute('aria-pressed', String(full()));
    notice.textContent = focusMode ? 'Full screen unavailable. Using focus mode. Press F or Esc to exit.' : '';
    fitSlide();
  }
  function closeHints() {
    stage.querySelectorAll('details[open]').forEach(el => { el.open = false; });
  }
  function update() {
    document.body.classList.toggle('presentation', present);
    controls.hidden = !present;
    slides.forEach((slide, i) => { slide.hidden = present && i !== active; });
    // Deep links should paint the diagram on the first frame, even in an embed.
    if (present) {
      const illustration = slides[active].querySelector('img');
      if (illustration) illustration.loading = 'eager';
    }
    byId('slide-status').textContent = `${active + 1} / ${slides.length}`;
    prev.disabled = active === 0;
    next.disabled = active === slides.length-1;
    jump.value = active;
    jump.title = slides[active].querySelector('.step-ref')?.textContent || '';
    toggle.setAttribute('aria-pressed', String(present));
    controls.style.setProperty('--progress', `${100 * (active + 1) / slides.length}%`);
    syncAnswer();
    syncFullscreen();
  }
  function visit(index, write = true) {
    closeHints();
    active = clamp(index);
    if (write) {
      const url = new URL(location.href);
      url.searchParams.set('present', present ? '1' : '0');
      url.hash = slides[active].id;
      history.replaceState(null, '', url);
      window.frameElement?.dispatchEvent(new Event('presentationchange'));
    }
    update();
    if (present) {
      window.scrollTo({top:0, behavior:'instant'});
      slides[active].querySelectorAll('pre,.table-wrap').forEach(node => { node.scrollLeft = 0; });
    } else {
      slides[active].scrollIntoView({block:'start', behavior:'instant'});
    }
  }
  async function exitFullscreen() {
    focusMode = false;
    if (document.fullscreenElement) await document.exitFullscreen();
    syncFullscreen();
  }
  async function fullscreen() {
    if (full()) return exitFullscreen();
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      focusMode = true;
    }
    syncFullscreen();
  }
  async function setPresent(value, index = active) {
    if (!value && full()) await exitFullscreen();
    present = value;
    visit(index);
    (present ? answerButton : slides[active].querySelector('.present-from')).focus({preventScroll:true});
  }
  function reveal() {
    const answer = answers[active];
    answer.open = !answer.open;
    syncAnswer();
    fitSlide();
    if (answer.open) {
      const box = answer.closest('.question-box');
      if (box.getBoundingClientRect().bottom > innerHeight) {
        box.scrollIntoView({block:'nearest',behavior:'instant'});
      }
    }
  }
  function pause() {
    if (curtain.open) curtain.close();
    else curtain.showModal();
  }

  toggle.addEventListener('click', () => setPresent(true));
  prev.addEventListener('click', () => visit(active - 1));
  next.addEventListener('click', () => visit(active + 1));
  jump.addEventListener('change', () => {
    visit(Number(jump.value));
    jump.blur(); // Return arrow keys to slide navigation after choosing a slide.
  });
  answerButton.addEventListener('click', reveal);
  fullButton.addEventListener('click', fullscreen);
  document.addEventListener('fullscreenchange', syncFullscreen);
  byId('slide-exit').addEventListener('click', () => setPresent(false));
  byId('slide-blank').addEventListener('click', pause);
  byId('slide-resume').addEventListener('click', pause);
  byId('slide-help').addEventListener('click', () => guide.showModal());
  byId('guide-close').addEventListener('click', () => guide.close());
  stage.addEventListener('toggle', event => {
    const notes = event.target;
    if (!present || !notes.matches('.teacher')) return;
    fitSlide();
    if (notes.open) notes.scrollIntoView({block:'nearest', behavior:'instant'});
  }, true);

  document.addEventListener('keydown', event => {
    if (!present || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
    const key = event.key.toLowerCase();
    if (curtain.open || guide.open) {
      if (key === 'b' && curtain.open && !event.repeat) pause();
      if (key === '?' && guide.open && !event.repeat) guide.close();
      return;
    }
    const commands = {
      arrowright: () => visit(active + 1), pagedown: () => visit(active + 1),
      arrowleft: () => visit(active - 1), pageup: () => visit(active - 1),
      home: () => visit(0), end: () => visit(slides.length - 1),
      a: reveal, f: fullscreen, b: pause, '?': () => guide.showModal(),
      escape: () => full() ? exitFullscreen() : setPresent(false)
    };
    if (Object.hasOwn(commands, key)) {
      event.preventDefault();
      if (!event.repeat || key.startsWith('arrow')) commands[key]();
    }
  });

  // Leave horizontal scrolling to wide code blocks and tables. Never intercept pinch-to-zoom.
  let touch = null;
  stage.addEventListener('touchstart', event => {
    const scrollable = event.target.closest('pre,.table-wrap');
    touch = present && event.touches.length === 1 && !event.target.closest('button,a,summary') &&
      !(scrollable && scrollable.scrollWidth > scrollable.clientWidth) ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touch = null; });
  stage.addEventListener('touchend', event => {
    if (!touch || !present) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 64 && Math.abs(dx) > 2 * Math.abs(dy)) visit(active + (dx < 0 ? 1 : -1));
  }, {passive:true});

  window.addEventListener('hashchange', () => {
    if (/^#step-\d+$/.test(location.hash)) visit(urlIndex(), false);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && present) visit(active, false);
  });
  if (present) visit(active, false);
  else update();
 }
 const bubble=document.getElementById('bubble-lab');
 if(bubble){
  let values,index,pass,swapped,done;
  const status=document.getElementById('bubble-status');
  const display=()=>{const box=document.getElementById('bubble-values');box.replaceChildren();values.forEach((value,i)=>{const cell=document.createElement('div');cell.className='array-cell'+(!done&&(i===index||i===index+1)?' active':'');cell.textContent=value;box.append(cell);});document.getElementById('bubble-next').disabled=done;};
  const reset=()=>{values=[4,7,2,1];index=0;pass=1;swapped=false;done=false;status.textContent='Pass 1 · Predict whether the highlighted pair will swap.';display();};
  document.getElementById('bubble-next').addEventListener('click',()=>{
   const left=values[index],right=values[index+1],change=left>right;
   if(change){[values[index],values[index+1]]=[right,left];swapped=true;}
   const comparisons=(pass-1)*(values.length-1)+index+1;
   let message=`Pass ${pass} · ${comparisons} pair${comparisons===1?'':'s'} compared · ${left} ${change?'>':'≤'} ${right}. ${change?'Swapped.':'Kept in order.'}`;
   index++;
   if(index===values.length-1){
    if(!swapped){done=true;message=`Sorted · ${pass} passes · ${comparisons} comparisons. No swaps on the last pass.`;}
    else{pass++;index=0;swapped=false;message+=` Begin pass ${pass}.`;}
   }
   status.textContent=message;display();
  });document.getElementById('bubble-reset').addEventListener('click',reset);reset();
 }
 const array=document.getElementById('array-lab');
 if(array){
  const data=[[4,7],[2,20],[0,6]],table=document.createElement('table'),body=table.createTBody();let step=0,total=0;
  data.forEach((row,r)=>{const tr=body.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=`Student ${r+1}`;tr.append(th);row.forEach(v=>{tr.insertCell().textContent=v;});});
  document.getElementById('array-table').append(table);
  const clear=()=>{[...table.querySelectorAll('td')].forEach(td=>{td.style.background='';});};
  document.getElementById('array-next').addEventListener('click',()=>{
   const row=Math.floor(step/2),col=step%2;if(col===0)total=0;total+=data[row][col];clear();body.rows[row].cells[col+1].style.background='#e4ddff';
   document.getElementById('array-status').textContent=`Student = ${row+1}, Quiz = ${col+1}: add ${data[row][col]}; Total = ${total}.`+(col===1?` Output row total ${total}.`:'');
   step++;document.getElementById('array-next').disabled=step===6;
  });
  document.getElementById('array-reset').addEventListener('click',()=>{step=0;total=0;clear();document.getElementById('array-next').disabled=false;document.getElementById('array-status').textContent='Before the first row: Total = 0.';});
  document.getElementById('array-status').textContent='Before the first row: Total = 0.';
 }
 const sql=document.getElementById('sql-lab');
 if(sql){
  const books=[['Algorithms',12,true],['Programming',18,false],['Logic',9,true],['Databases',15,true]];
  const update=()=>{
   const input=document.getElementById('sql-price'),price=Number(input.value),stock=document.getElementById('sql-stock').checked,desc=document.getElementById('sql-order').value==='desc';
   if(input.value===''||!Number.isFinite(price)||!input.checkValidity()){document.getElementById('sql-query').textContent='Enter a price from 0 to 100.';document.getElementById('sql-result').replaceChildren();return;}
   const rows=books.filter(b=>b[1]>=price&&(!stock||b[2])).sort((a,b)=>desc?b[1]-a[1]:a[1]-b[1]);
   document.getElementById('sql-query').textContent=`SELECT Title, Price\nFROM BOOK\nWHERE Price >= ${price}${stock?' AND InStock = TRUE':''}\nORDER BY Price ${desc?'DESCENDING':'ASCENDING'};`;
   const out=document.getElementById('sql-result');out.replaceChildren();const caption=document.createElement('p');caption.textContent=`${rows.length} matching records`;out.append(caption);
   const table=document.createElement('table'),head=table.createTHead().insertRow();['Title','Price'].forEach(x=>{const th=document.createElement('th');th.scope='col';th.textContent=x;head.append(th);});const body=table.createTBody();
   rows.forEach(b=>{const tr=body.insertRow();b.slice(0,2).forEach(x=>{tr.insertCell().textContent=x;});});out.append(table);
  };sql.addEventListener('input',update);update();
 }
})();
