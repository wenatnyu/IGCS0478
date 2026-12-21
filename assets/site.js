// Course titles are public. Card names are obtained separately, on an unlocked page.
(() => {
  'use strict';
  const root = new URL('../',document.currentScript.src);
  const href = file => new URL(file,root).href;
  const page = location.pathname.slice(root.pathname.length);
  const worksheet = document.body.hasAttribute('data-worksheet');
  const topicNumber = document.body.dataset.topic;
  if (/^(?:[1-9]|10)$/.test(topicNumber)) {
    document.documentElement.style.setProperty('--assessment-title', '"Topic ' + topicNumber + '"');
  }
  function courseLink(link) {
    if (worksheet) {
      // Leave the answer fields in the original tab, even when storage is blocked.
      link.target = '_blank';
      link.rel = 'noopener';
    }
    return link;
  }
  const bar = document.createElement('div');
  bar.className = 'site-head';
  const nav = [['index.html','Topics'],['labs.html','Labs'],['study.html','Study'],['past-papers.html','Past papers'],['resource-library.html','Resources']];
  const links = nav.map(([file,title]) => {
    const active = file === (page || 'index.html') || (file === 'index.html' && page.startsWith('topic-')) ||
        (file === 'past-papers.html' && page === 'question-index.html') ||
        (file === 'resource-library.html' && page === 'editions.html');
    return '<a ' + (active?'aria-current="page" ':'')+'href="'+href(file)+'">'+title+'</a>';
  }).join('');
  bar.innerHTML = '<div class="site-inner"><a class="site-logo" href="'+href('index.html')+'">'+
    '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#344ed0"/><path d="m8 10 6 6-6 6m9 0h7" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>IGCS<span>0478</span></a>'+
    '<nav aria-label="Course" id="site-links">'+links+'</nav>'+
    '<button class="site-search" aria-label="Search course" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><span>Search course</span><kbd>/</kbd></button>'+
    '<button class="site-menu" aria-label="Menu" aria-expanded="false" aria-controls="site-links"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button></div>';
  const lock = document.querySelector('.class-lock');
  if (lock) bar.querySelector('.site-menu').before(lock);
  const skip = document.querySelector('body > .skip');
  if (skip) skip.after(bar);
  else document.body.prepend(bar);
  document.body.classList.add('has-site');
  bar.querySelectorAll('a').forEach(courseLink);
  const atHome = !page || page==='index.html';
  function homeRoute() {
    let home = atHome ? location.search : null;
    if(!atHome) try {home=sessionStorage.getItem('igcs0478:home');} catch {}
    if(home==null && document.referrer){
      const previous=new URL(document.referrer);
      if(previous.origin===root.origin && [root.pathname,root.pathname+'index.html'].includes(previous.pathname)) home=previous.search;
    }
    const params=new URLSearchParams(home || '');
    const route=new URL('index.html',root);
    const mode=params.get('mode'), value=params.get('byte');
    if(['revise','practise','teach'].includes(mode))route.searchParams.set('mode',mode);
    if(/^\d{1,3}$/.test(value) && Number(value)<256)route.searchParams.set('byte',value);
    return route;
  }
  if(atHome){
    // Fragment links on the homepage keep the current mode and register query.
    bar.querySelector('.site-logo').href='#';
    bar.querySelector('#site-links a').href='#topics';
  } else {
    const route = homeRoute();
    if(route.search)for(const link of document.querySelectorAll('a[href*="index.html"]')){
      if(link.href.split('#')[0]===href('index.html'))link.href=route.href+link.hash;
    }
  }
  function searchTarget(path) {
    if (path === 'index.html') return homeRoute().href;
    // course.js updates this link whenever the register changes, including Back.
    if (atHome && path === 'labs.html#binary') return document.querySelector('.byte-top a')?.href || href(path);
    return href(path);
  }
  const menu = bar.querySelector('.site-menu');
  const linksPanel = bar.querySelector('#site-links');
  const toggle = open => {
    menu.setAttribute('aria-expanded',String(open));
    bar.classList.toggle('expanded',open);
  };
  // Match keyboard order to the visible header in both layouts.
  const narrow = matchMedia('(max-width:790px)');
  function arrange() {
    const current = document.activeElement;
    toggle(false);
    if (narrow.matches) {
      menu.after(linksPanel);
      if (linksPanel.contains(current)) menu.focus();
    } else {
      bar.querySelector('.site-search').before(linksPanel);
      if (current===menu) linksPanel.querySelector('a').focus();
      else if (linksPanel.contains(current)) current.focus();
    }
  }
  narrow.addEventListener('change',arrange);
  arrange();
  menu.onclick = e => {
    const opening = !bar.classList.contains('expanded');
    toggle(opening);
    if (opening && !e.detail) linksPanel.querySelector('a').focus();
  };
  bar.addEventListener('keydown',e => {
    if (e.key === 'Escape' && bar.classList.contains('expanded')) { toggle(false);menu.focus(); }
  });
  bar.addEventListener('focusout',e => {
    if (e.relatedTarget && !bar.contains(e.relatedTarget)) toggle(false);
  });
  const dialog = document.createElement('dialog');
  dialog.className = 'site-dialog';
  dialog.setAttribute('aria-label','Search course');
  dialog.innerHTML = '<div><input type="search" placeholder="Topic, lesson or term · 搜索课程" aria-label="Search topics and lessons" autocomplete="off" maxlength="120"><button aria-label="Close search">Esc</button></div>'+
    '<p role="status"></p><nav aria-label="Search results"></nav><a class="question-search" hidden>Find exam questions ↗</a>';
  document.body.append(dialog);
  const input = dialog.querySelector('input'), results = dialog.querySelector('nav');
  const finder = dialog.querySelector('.question-search');
  courseLink(finder);
  const normal = value => value.normalize('NFKC').toLowerCase().replace(/[’']/g,'')
    .replace(/[^\p{L}\p{N}.]+/gu,' ').replace(/(\d)\s*\.\s*(?=\d)/g,'$1.').trim();
  const compact = value => normal(value).replaceAll(' ','');
  function matches(words, query) {
    if (!query) return false;
    // Short codes such as AI, OR and PC must remain whole words.
    const tokens = words.split(' ');
    if (query.split(' ').every(part => /^[a-z]{1,3}$|^\d+(\.\d+)?$/.test(part)
        ? tokens.includes(part) : words.includes(part))) return true;
    return /^[a-z ]{4,}$/.test(query) && compact(words).includes(compact(query));
  }
  // Reuse a single, authenticated request on glossary and study pages.
  // Keep definitions out of the generated directory and browser storage.
  let cardsRequest;
  function loadCards() {
    if (!cardsRequest) {
      cardsRequest = fetch(href('resources/study-cards.json'),{cache:'no-store'})
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    }
    return cardsRequest;
  }
  // Shared by the course dialog and the question finder. A letter owns its
  // roman-numeral children, but (i) is never the prefix of (ii).
  const referenceText = text => text.normalize('NFKC').toLowerCase()
    .replace(/[‐‑–—]/g,'-').replace(/\s+/g,'');
  function questionNumber(text) {
    const m = referenceText(text).match(/^q?0*(\d+)(?:-?([a-z()]+))?$/);
    if (!m) return null;
    const suffix = (m[2] || '').replace(/[()]/g,'');
    if (suffix && !/^[a-z][ivx]*$/.test(suffix)) return null;
    return item => item.q===m[1] && (!suffix || item.part.replace(/[()]/g,'')===suffix ||
      item.part.startsWith(suffix+'('));
  }
  function questionReference(text) {
    // In “Q7 AI” or “Q3 DIV” the last word is a tag. Compact “Q7ai”
    // and spaced “Q7 (a) i” still name the first child of part (a).
    const word = text.normalize('NFKC').trim().match(/\s+([a-z]{2,})$/i)?.[1];
    if (word && !/^[ivx]+$/i.test(word)) return null;
    const ref = referenceText(text).match(/^(?:pmt)?([msw]\d\d\/?\d\d|(?:10|[1-9])(?:\.\d+)?)(q|-)(s?)(\d.*)$/);
    if (!ref) return null;
    const src = ref[1].replace('/',''), id = ref[2]==='-', scenario = !!ref[3];
    const number = questionNumber(ref[4]);
    if (!number) return null;
    // Match src + number on the same record. A PMT item's origin refers
    // to the exam, but its question number belongs to the compilation.
    return item => (item.src===src || (!id && item.src.startsWith(src+'.'))) &&
      (!(id || scenario) || scenario===!!item.set) && number(item);
  }
  function tagTitle(tag,names) {
    const subject = {COUNT:'SQL ',SUM:'SQL ',Counting:'算法',Total:'算法'}[tag] || '';
    return tag+' · '+subject+names[0];
  }
  // Only an explicit chapter is a scope. Keep lesson numbers, e.g. 3.2,
  // and exam codes intact when matching the remaining words.
  function topicQuery(query) {
    const scope = query.match(/(?<![a-z\d])(?:topic|chapter|t)\s*(\d+)(?![\da-z.])|第?\s*(\d+|[一二三四五六七八九十])\s*章/i);
    if (!scope) return {topic:null, text:query};
    const code = scope[1] || scope[2];
    const topic = /^\d+$/.test(code) ? Number(code) : '一二三四五六七八九十'.indexOf(code)+1;
    return {topic, text:query.replace(scope[0],' ').trim().replace(/\s+/g,' ')};
  }
  window.CourseLookup = {normal, compact, matches, topicQuery, loadCards, questionNumber, questionReference, tagTitle};
  const indexRow = ([name,label,path,aliases]) => ({
    name, label, path, words:normal([name,label,aliases.terms || aliases].join(' ')),
    titles:label.startsWith('Card ') || label==='Questions' ? name.split(' · ').map(normal) : [normal(name)],
    chapter:Number(path.match(/(?:^topic-|[?&]topic=)(\d+)/)?.[1] || label.match(/^(?:Lab|Practice) (\d+)/)?.[1]),
    topics:aliases.topics
  });
  const directory = window.CourseDirectory.map(indexRow);
  // The same digits can identify two different things. For example, lesson
  // 9.2 is SQL, but the second objective of Topic 9 is about field types.
  const goalsByPath = new Map();
  for (const {path,label} of directory) {
    if (!label.startsWith('Syllabus ')) continue;
    if (!goalsByPath.has(path)) goalsByPath.set(path,[]);
    goalsByPath.get(path).push(label.slice(9));
  }
  let cardRows = [];
  let canLookup = !!lock || !!(!worksheet && page && page!=='index.html' && page!=='privacy.html' && !page.endsWith('-overview.html'));
  let accessVersion = 0;
  const questionPath = find => 'question-index.html?' + new URLSearchParams({find});
  let questionRequest, questionRows = [], parts = [];
  function readQuestions(version) {
    // Fetch once, and retain only titles and references in the course search.
    const data = window.questionIndexReady || fetch(href('resources/question-index.json'),{cache:'no-store'})
      .then(response => response.ok ? response.json() : null);
    return data.then(index => {
      if (!index || version !== accessVersion) return;
      questionRows = Object.entries(index.searchTags).map(([tag,names]) => ({
        ...indexRow([tagTitle(tag,names),'Questions',questionPath(tag),names.join(' ')]),
        terms:[tag,...names].map(normal)
      }));
      parts = index.items.map(({id,src,q,part,skill,set}) => ({id,src,q,part,skill,set}));
      if (dialog.open && input.value) update();
    }).catch(() => {}); // The question finder link still works independently.
  }
  function references(raw, match) {
    const found = parts.filter(match).map(item => {
      const label = /^\d/.test(item.src) ? 'PMT '+item.src : item.src.toUpperCase();
      const number = item.q + item.part.replace(/^([a-z])/,'($1)');
      return {label, name:'Q'+number+' · '+(item.set ? item.set+' · ' : '')+item.skill, path:questionPath(item.id)};
    });
    if (found.length>1) {
      found.unshift({label:'Questions',name:raw+' · All '+found.length+' parts',path:questionPath(raw)});
    }
    return found;
  }
  function numberWords(query) {
    return query
      .replace(/^(?:lesson|课时|课次)\s*0*(?=\d+\.\d+)/,'lesson ')
      .replace(/^(?:syllabus(?:\s+objective)?|objective|考纲(?:目标)?|目标|大纲)\s*0*(?=\d+\.\d+)/,'syllabus ');
  }
  function search(query) {
    if (!query) return directory.filter(row => row.label.startsWith('Topic '));
    query = query.replace(/^(?:topic|chapter|t)\s*0*(\d+\.\d+)/,'$1');
    const {topic,text:remainder} = topicQuery(query);
    const text = numberWords(remainder)
      .replace(/^(worksheet|lesson|syllabus|practice|glossary|slides|课时|考纲)(?=\d)/,'$1 ')
      .replace(/(\d)(?=worksheet|practice|slides)/g,'$1 ')
      .replace(/工作纸|作业|课件|复习笔记|真题题库|题库|测评/g,' $& ').trim().replace(/\s+/g,' ');
    const code = text.match(/^(lesson|syllabus) (\d+\.\d+)(?: |$)/);
    const numeric = /^\d+(\.\d+)?$/.test(text);
    const exactTags = questionRows.filter(row => row.terms.includes(text));
    const rows = text ? directory.concat(cardRows,exactTags.length ? exactTags : questionRows) : directory;
    const ranked = [];
    for (const row of rows) {
      const {label,words,chapter} = row;
      if (topic !== null && chapter !== topic && !row.topics?.includes(topic)) continue;
      if (code && code[1]==='syllabus' && label !== 'Syllabus '+code[2]) continue;
      if (code && code[1]==='lesson' && label !== code[2] &&
          (text===code[0] || words.match(/\blesson (\d+\.\d+)/)?.[1]!==code[2])) continue;
      if (label.startsWith('Syllabus ') && !numeric && !/syllabus|objective|考纲|目标/.test(text)) continue;
      if (numeric) {
        if (label !== text && label !== 'Topic '+text && !label.startsWith(text+'.') &&
            label !== 'Syllabus '+text && label !== 'Practice '+text) continue;
      } else if (text && !matches(words,text)) continue;
      const rank = normal(label)===text || label==='Topic '+text || label==='Topic '+topic && !text ? 0 :
        row.titles.includes(text) ? 1 : label.startsWith('Lab ') ? 2 : /^\d+\./.test(label) ? 3 :
        label.startsWith('Card ') ? 5 : 4;
      ranked.push({row,rank});
    }
    const seen = new Set();
    return ranked.sort((a,b)=>a.rank-b.rank).map(hit=>hit.row)
      .filter(({path}) => !seen.has(path) && seen.add(path));
  }
  function update() {
    const raw = input.value.trim();
    const query = numberWords(normal(raw));
    const ref = questionReference(raw);
    const hits = ref ? references(raw,ref) : search(query);
    const number = query.match(/^(?:(?:topic|chapter|lesson|t)\s*)?0*(\d+\.\d+)$/)?.[1];
    const lesson = number && directory.find(row=>row.label==='Practice '+number);
    const goal = query.match(/^syllabus (\d+\.\d+)$/)?.[1] ||
      (!lesson && number && hits.some(row=>row.label==='Syllabus '+number) ? number : null);
    const chapter = hits[0]?.label.startsWith('Topic ') ? hits[0].chapter : null;
    const focusFinder = document.activeElement===finder;
    // Navigation terms are not question text. Don't offer an empty finder
    // search below a direct bank link or a list of teaching materials.
    const bank = /^question-index\.html(?:\?topic=\d+)?$/.test(hits[0]?.path);
    const materials = hits.length && hits.every(row => /^(?:Worksheet|Lesson|Slides|Teach|Notes|Paper|Resources)\b/.test(row.label));
    finder.href = href(bank ? hits[0].path : lesson ? lesson.path : chapter ? 'question-index.html?topic='+chapter :
      questionPath(goal ? 'Syllabus '+goal : raw));
    finder.hidden = !query || !!(ref && hits.length) || bank || materials ||
      hits.some(row=>row.label==='Questions' && href(row.path)===finder.href);
    finder.textContent = lesson ? 'Practise lesson '+number+' ↗' : goal ? 'Lesson sets for syllabus '+goal+' ↗' :
      chapter ? 'Find Topic '+chapter+' questions ↗' :
      ref ? 'Find '+raw+' ↗' : 'Find exam questions · 逐题检索 ↗';
    dialog.querySelector('p').textContent = !query ? 'Try Lesson 7.2, 考纲 7.4, AI or 工作纸' :
      ref ? 'Question reference · 题号' : hits.length ? hits.length+' result'+(hits.length===1?'':'s') : 'No course matches. Try the question finder.';
    const focused = document.activeElement?.closest('.site-dialog nav a')?.href;
    results.replaceChildren();
    for (const {name,label,path} of hits) {
      const a = courseLink(document.createElement('a'));
      const small = document.createElement('span');
      const goals = /^\d+\.\d+$/.test(label) && goalsByPath.get(path);
      small.textContent = goals ? 'Lesson '+label : label;
      a.append(small, goals && (number || goal) ? name+' · Syllabus '+goals.join(' / ') : name);
      a.href = searchTarget(path);
      results.append(a);
      if (a.href === focused) a.focus();
    }
    if (!focused) results.scrollTop = 0;
    if (focusFinder && finder.hidden) (results.firstChild || input).focus();
  }
  function open() {
    if (narrow.matches && linksPanel.contains(document.activeElement)) menu.focus();
    toggle(false);
    input.value = '';
    update();
    dialog.showModal();
    input.focus();
    loadLookup();
  }
  function loadLookup() {
    if (!canLookup) return;
    const version = accessVersion;
    questionRequest ||= readQuestions(version);
    if (!cardRows.length) loadCards().then(cards => {
      if (!cards || version !== accessVersion) return;
      cardRows = Object.entries(cards).flatMap(([n,terms]) =>
        Object.entries(terms).map(([term,[zh]]) => indexRow([
          term+' · '+zh,'Card '+n,'study.html?'+new URLSearchParams({topic:n,term}),'词卡'
        ])));
      if (dialog.open && input.value) update();
    });
  }
  // Refresh in place so a public worksheet keeps the student's unsaved input.
  window.addEventListener('classroom-access', ({detail: unlocked}) => {
    canLookup = unlocked;
    accessVersion++;
    cardsRequest = questionRequest = null;
    cardRows = []; questionRows = []; parts = [];
    bar.querySelector('.class-lock')?.remove();
    if (unlocked) bar.querySelector('.site-menu').insertAdjacentHTML('beforebegin',
      '<form class="class-lock" action="/lock" method="post"><button type="submit" title="Resources unlocked · Lock resources">Lock resources</button></form>');
    update();
    if (dialog.open) loadLookup();
  });
  if (root.pathname === '/IGCS0478/' && !document.querySelector('script[data-protected]')) {
    const access = document.createElement('script');
    access.src = href('assets/classroom-access.js');
    document.head.append(access);
  } else if (!lock && root.pathname === '/' && ['127.0.0.1','localhost'].includes(location.hostname)) {
    const session = document.createElement('script');
    session.src = href('assets/classroom-session.js');
    document.head.append(session);
  }
  bar.querySelector('.site-search').onclick = open;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target===dialog || e.target.closest('a')) dialog.close(); });
  input.addEventListener('input',update);
  dialog.addEventListener('keydown',e => {
    if (e.isComposing) return;
    if (e.key==='Escape') {
      // Match the Esc button even when a search input has a non-empty value.
      e.preventDefault();
      dialog.close();
      bar.querySelector('.site-search').focus({preventScroll:true});
      return;
    }
    const target = e.target;
    const next = finder.hidden ? input : finder;
    if (target === input && e.key === 'Enter') {
      e.preventDefault();
      (results.firstChild || (finder.hidden ? null : finder))?.click();
    }
    if (e.key==='ArrowDown'||e.key==='ArrowUp') {
      e.preventDefault();
      if (target===input) (e.key==='ArrowDown'?results.firstChild||next:finder.hidden?results.lastChild:finder)?.focus();
      else if (target===finder) (e.key==='ArrowDown'?input:results.lastChild||input).focus();
      else if (target.tagName==='A') (e.key==='ArrowDown'?target.nextSibling||next:target.previousSibling||input).focus();
    }
  });
  document.addEventListener('keydown',e => {
    if (!dialog.open && !document.body.matches('.presentation,.fullscreen-lesson,.lab-focus') &&
        !e.target.closest('input,select,textarea,[contenteditable]') && !e.ctrlKey && !e.altKey &&
        !e.metaKey && e.key==='/') {e.preventDefault();open();}
  });
})();
