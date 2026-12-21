(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const fields = ['find', 'topic', 'category'];
  const limit = 12;
  const input = get('find');
  const views = [...document.querySelectorAll('.views button')];
  const form = get('edition-filters');
  let view = 'study', page = 1;
  function node(parent, tag, value, cls) {
    const el = document.createElement(tag);
    if (value) el.textContent = value;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  }
  function link(parent, text, url, cls) {
    const a = node(parent, 'a', text, cls);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  const fold = s => s.normalize('NFKC').toLowerCase().replace(/[–—]/g, '-');
  const ranges = pairs => pairs.map(([a,b]) => a===b ? a : a+'–'+b).join(', ');
  const rangeText = (r,field) => ranges(r[field+'_ranges'] || [r[field+'_pages']]);
  const key = r => r.path.match(/0478_([msw]\d\d)_(?:qp|ms)_(\d\d)\.pdf$/);
  const label = r => r.label || (r.topic===6 ? r.path.split('/').pop().replace('-classroom.pptx','').replaceAll('-',' ') : 'Topic '+r.topic) + ' · Editable slides';
  function entry(r,topics,categories) {
    const row = node(get('records'),'div','','record');
    const detail = node(row,'details');
    const summary = node(detail,'summary','','columns');
    const resource = node(summary,'span','','title');
    node(resource,'b',label(r));
    const label2 = r.topic ? 'T'+r.topic+' · '+topics[r.topic] : categories[r.category];
    node(resource,'small',label2);
    node(summary,'span',r.edition,'edition-cell');
    node(summary,'span',r.slides ? r.slides+' slides' : r.page_count===1 ? '1 page' : r.page_count+' pp.','length');
    const meta = node(detail,'div','','meta');
    if (r.status==='archive') {
      const note = node(meta,'p','Archive · 旧版资料 ','notice');
      if (r.preferred) link(note,'Open recommended edition ↗',r.preferred);
    }
    if (r.correction) link(meta,'Corrections · '+r.correction,'question-index.html?source=notes&topic='+r.topic,'notice');
    if (r.notice) node(meta,'p',r.notice,'notice');
    if (r.note) node(meta,'p',r.note);
    const facts = node(meta,'dl');
    function fact(title,value) {
      node(facts,'dt',title);
      return node(facts,'dd',value);
    }
    fact('Access','Class password required · 需课堂密码');
    fact('Redistribution','Permission unconfirmed · 公开分发权限待核');
    fact('Source',r.source || 'IGCS0478 · Topic '+r.topic+' classroom deck');
    if (r.source_notice) fact('Source notice',r.source_notice);
    if (r.source_url) link(fact('Online'),new URL(r.source_url).hostname+' ↗',r.source_url);
    if (r.page_count) fact('Source PDF',rangeText(r,'source_pdf'));
    if (r.printed_pages || r.printed_ranges) fact('Printed',rangeText(r,'printed'));
    if (r.sections) fact('Lesson → slide',Object.entries(r.sections).map(([code,slide])=>code+' → '+slide).join('    ·    '));
    const id = key(r);
    if (id) link(fact('Questions'),'0478/'+id[2]+' · '+id[1]+' ↗','question-index.html?source=papers&find='+id[1]+id[2]);
    fact('SHA-256',r.sha256).className = 'digest';
    // Flag corrections before opening an original or a superseded PDF.
    const flagged = r.correction || r.notice || r.status==='archive';
    const bar = node(row,'div','','open-file');
    if (flagged) {
      const flag = node(resource,'small',r.status==='archive' ? 'Archive' : r.correction ? 'Corrections' : r.notice,'flag');
      flag.lang = 'en';
    }
    const a = link(bar,r.slides ? 'PPTX ↓' : 'PDF ↗',r.path);
    a.setAttribute('aria-label',a.textContent+' · '+label(r));
    if (r.correction) {
      const fix = link(bar,'勘误','question-index.html?source=notes&topic='+r.topic,'notice');
      fix.title = r.correction;
    }
  }
  function init({resources,classroom_decks:decks,topics,scope}) {
    const {categories} = scope;
    for (const [key,title] of Object.entries(categories)) get('category').add(new Option(title,key));
    for (const key of Object.keys(topics)) get('topic').add(new Option('Topic '+key,key));
    get('totals').textContent = resources.length+' PDFs  /  '+decks.length+' PPTX';
    const order = Object.keys(categories);
    const rows = [...resources,...decks].map(r=>{
      const ref=key(r);
      const terms=[r.edition,label(r),r.source,r.source_notice,r.source_url,r.path,categories[r.category],r.note,r.notice,r.correction,
        r.topic && 'topic '+r.topic+' '+topics[r.topic],ref && '0478/'+ref[2]+' '+ref[1]+ref[2],
        r.category==='notes' && '复习笔记 revision notes',
        r.category==='slides' && '幻灯片 备课 presentation',
        r.path.includes('worksheet') && '工作纸 作业',
        r.category==='exam' && (r.path.includes('_qp_')?'question paper 题卷':'mark scheme 评分标准'),
        r.status==='archive' && '旧版 archive'].filter(Boolean);
      const rank = r.path===scope.syllabus ? -3 : r.path===scope.update ? -2 : r.category==='report' ? -1 : order.indexOf(r.category);
      return {r,rank,words:fold(terms.join(' '))};
    }).sort((a,b)=>a.rank-b.rank || a.r.topic-b.r.topic ||
      (a.r.category==='exam' ? b.r.edition.slice(-4).localeCompare(a.r.edition.slice(-4)) : 0));
    function render(save=true) {
      const {topic,text}=window.CourseLookup.topicQuery(fold(input.value.trim()));
      const query=text.split(/\s+/);
      const hits=rows.filter(({r,words})=>
        (view==='all' || (view==='archive')===(r.status==='archive')) &&
        (topic===null || topic===r.topic) &&
        (!get('topic').value || +get('topic').value===r.topic) &&
        (!get('category').value || get('category').value===r.category) &&
        query.every(q=>words.includes(q)));
      for (const button of views) button.setAttribute('aria-pressed',String(view===button.value));
      const pages = Math.max(1,Math.ceil(hits.length/limit));
      page = Math.max(1,Math.min(page,pages));
      const first = (page-1)*limit;
      get('matches').textContent = hits.length ? (first+1)+'–'+Math.min(first+limit,hits.length)+' of '+hits.length+' files' : 'No matching files';
      get('current').textContent = page+' / '+pages;
      get('prev').disabled = page===1;
      get('next').disabled = page===pages;
      get('records').replaceChildren();
      if (!hits.length) {
        const msg = node(get('records'),'div','No match in this view. ','empty');
        const reset = node(msg,'button',view==='all'?'Reset filters':'Search all files');
        reset.onclick=()=>{if(view==='all') form.reset(); else {view='all';render();}};
      }
      for(const {r} of hits.slice(first, first+limit)) entry(r,topics,categories);
      const url=new URL(location.href);
      for(const k of [...fields,'view','page']) url.searchParams.delete(k);
      for(const k of fields) if(get(k).value) url.searchParams.set(k,get(k).value);
      if(view!=='study') url.searchParams.set('view',view);
      if(page>1) url.searchParams.set('page',page);
      if(save && url.href!==location.href) history.replaceState(null,'',url);
    }
    function restore() {
      const params = new URLSearchParams(location.search);
      for(const k of fields) get(k).value=params.get(k)||'';
      view=views.find(btn=>btn.value===params.get('view'))?.value||'study';
      page=parseInt(params.get('page'),10)||1;
      render(false);
    }
    function change() {page=1;render();}
    for(const btn of views) btn.onclick=()=>{view=btn.value;change();};
    form.oninput=change;
    form.onsubmit=e=>{e.preventDefault();change();};
    form.onreset=e=>{
      e.preventDefault();
      view='study';
      for(const k of fields) get(k).value='';
      change();
      input.focus();
    };
    get('prev').onclick=()=>{page--;render();};
    get('next').onclick=()=>{page++;render();};
    window.addEventListener('popstate',restore);
    restore();
  }
  fetch('resources/catalog.json').then(r=>{
    if (!r.ok) throw Error('Sign in again');
    return r.json();
  }).then(init).catch(()=>{
    get('matches').textContent='Catalogue unavailable. Reload to unlock.';
  });
})();
