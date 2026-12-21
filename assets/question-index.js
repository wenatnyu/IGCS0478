(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const {questionNumber, questionReference, tagTitle} = window.CourseLookup;
  const form = el('filters'), limit = 12;
  const exams = {m:'Feb/Mar',s:'May/Jun',w:'Oct/Nov'};
  const isPaper = r => /^[msw]/.test(r.src);
  const origin = r => isPaper(r) ? r.src : r.origin || '';
  const year = r => origin(r) ? '20' + origin(r).slice(1,3) : '';
  const code = r => origin(r).slice(3);
  const part = r => r.q + r.part.replace(/^([a-z])/, '($1)');
  const paperName = r => origin(r) ?
    exams[origin(r)[0]] + ' ' + year(r) + ' · 0478/' + code(r) : 'Origin unconfirmed · 出处待核';
  const sourceName = r => (isPaper(r) ? paperName(r) : 'PMT ' + r.src + (r.set ? ' · '+r.set : '')) + ' · Q' + part(r);
  const assessed = r => r.assessed || [r.topic];

  // Parse structured references once per edit. The 7 in "PMT 7" must never
  // match 0478, and paper numbers must refer to the requested component.
  const normal = text => text.normalize('NFKC').toLowerCase().replace(/[‐‑–—]/g,'-').replace(/’/g,"'");
  const term = text => normal(text).replace(/[-\s·]+/g,' ').trim();
  const pattern = token => new RegExp('(?:^|[^a-z0-9])'+token.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')+'(?=$|[^a-z0-9])');
  function searchTests(text,keywords,examNumber) {
    const single=questionReference(text);
    if(single)return [single];
    const query=normal(text).trim()
      .replace(/(?:\blesson|课时|课次)\s*(?=\d)/g,'lesson')
      .replace(/(?:\bsyllabus|\bobjective|考纲|目标|大纲)\s*(?=\d)/g,'syllabus')
      .replace(/第\s*0*(\d+)\s*章/g,'topic$1')
      .replace(/(?:\btopic|\bchapter|\bt|章节)\s*0*(?=\d)/g,'topic')
      .replace(/(\bq|\dq)\s+(?=\d)/g,'$1')
      .replace(/\bpmt\s+(?=\d)/g,'pmt')
      .replace(/\s*\/\s*/g,'/')
      .replace(/\b([msw]\d\d)\/(?=\d\d)/g,'$1')
      .replace(/([\da-z)])\s+(?=\([a-z]+\))/g,'$1');
    if (!query) return [];
    // Prefer the complete expression (e.g. "central processing unit") over
    // independent words. Long aliases may be combined with references.
    const tokens=query.split(/[\s·]+/), tests=[];
    for (let i=0;i<tokens.length;) {
      const paired=/^q\d/.test(tokens[i+1]) && questionReference(tokens[i]+' '+tokens[i+1]);
      if(paired) { tests.push(paired); i+=2; continue; }
      let length=Math.min(6,tokens.length-i), keys;
      while(length && !(keys=keywords.get(term(tokens.slice(i,i+length).join(' '))))) length--;
      if(keys) {
        tests.push(r=>r.tags.some(tag=>keys.has(tag)));
        i+=length;
      } else tests.push(reference(tokens[i++]));
    }
    return tests;
    function reference(token) {
      const ref=questionReference(token);
      if(ref)return ref;
      const chapter=token.match(/^topic(\d+)$/);
      if(chapter) return r=>String(r.topic)===chapter[1];
      if(/^(?:lesson|syllabus)\d/.test(token))return (r,words,scope)=>scope.has(token);
      const pmt=token.match(/^pmt(\d+(?:\.\d+)?)?$/);
      if (pmt) return r=>!isPaper(r) && (!pmt[1] || r.src===pmt[1] || r.src.startsWith(pmt[1]+'.'));
      const paper=token.match(/^0478\/(\d+)$/);
      if (paper) return r=>code(r)===paper[1] && (!examNumber || isPaper(r));
      if (/^[msw]\d{4}$/.test(token)) return r=>(examNumber ? r.src : origin(r))===token;
      if (/^q\d/.test(token)) return questionNumber(token) || (()=>false);
      const word=term(token);
      if(!word)return ()=>false;
      if(/[\u3400-\u9fff]/.test(word))return (r,words)=>words.includes(word);
      const re=pattern(word);
      return (r,words)=>re.test(words);
    }
  }
  const append = (parent,tag,text,kind='') => {
    const item=document.createElement(tag);
    item.textContent=text;
    item.className=kind;
    parent.append(item);
    return item;
  };
  function initialise([{items,sources,topics,searchTags,reports = {}},{chapters,mockPapers}]) {
    const byId = new Map(items.map(item=>[item.id,item]));
    const groups = new Map();
    for (const r of items) {
      let base=r;
      while (base.same) base=byId.get(base.same);
      if (!groups.has(base.id)) groups.set(base.id,[]);
      groups.get(base.id).push(r);
    }
    const all = [...groups.values()];
    const aliases=new Map(), lessons=new Map(), scope=new Map(), root=new Map();
    for (const [tag,names] of Object.entries(searchTags)) {
      for (const name of [tag,...names]) {
        const key=term(name);
        if (!aliases.has(key)) aliases.set(key,new Set());
        aliases.get(key).add(tag);
      }
    }
    // Canonical keys are also the stable values written into tag links.
    // Keep the complete alias sets only for offering alternate meanings.
    const keywords=new Map(aliases), alternatives=new Map();
    for(const tags of aliases.values()) {
      if(tags.size>1)for(const tag of tags)alternatives.set(tag,tags);
    }
    for(const tag of Object.keys(searchTags))keywords.set(term(tag),new Set([tag]));
    for (const [key,group] of groups) {
      scope.set(key,new Set());
      for (const r of group) root.set(r.id,key);
    }
    const assigned=new Map();
    for (const chapter of chapters) {
      const opt=append(el('lesson'),'optgroup','');
      opt.label='Topic '+chapter.number+' · '+chapter.title;
      for (const lesson of chapter.lessons) {
        const {id,questions,syllabus}=lesson;
        const name=id+' · '+lesson.title.replace(/^\d+\.\d+\s+/,'');
        opt.append(new Option(name,id));
        const order=new Map();
        questions.forEach(key=>{
          if (!assigned.has(key)) assigned.set(key,[]);
          assigned.get(key).push(id);
          const primary=root.get(key);
          order.set(primary,key);
          const terms=scope.get(primary);
          terms.add('lesson'+id);
          for(const n of syllabus) terms.add('syllabus'+n);
        });
        lessons.set(id,{name,order,syllabus,href:chapter.overview+'#lesson-'+id.replace('.','-'),
          marks:questions.reduce((total,key)=>total+byId.get(key).score,0)});
      }
    }
    const words=new Map(items.map(r=>[r.id,term(
      [r.skill,r.id,sourceName(r),paperName(r),...assessed(r).map(n=>topics[n]),r.note,
        ...r.tags.flatMap(tag=>[tag,...searchTags[tag]])].join(' '))
    ]));
    for (const [n,title] of Object.entries(topics)) {
      el('filed').append(new Option(n+' · '+title,n));
      el('assessed').append(new Option('Skill '+n+' · '+title,'skill-'+n));
    }
    for (const n of [...new Set(items.map(year))].filter(Boolean).sort().reverse()) el('year').add(new Option(n,n));
    for (const n of [...new Set(items.map(r=>r.score))].sort((a,b)=>a-b)) el('marks').add(new Option(n,n));
    for (const n of [...new Set(items.map(code))].filter(Boolean).sort()) el('paper').add(new Option('0478/'+n,n));
    const papers=items.filter(isPaper).length;
    const unknown=items.filter(r=>!origin(r)).length;
    const picks=[...assigned.keys()].map(key=>byId.get(key));
    const pickedGroups=[...new Set(picks.map(r=>root.get(r.id)))].map(key=>groups.get(key));
    el('recent-picks').textContent+=' · '+picks.filter(r=>year(r)==='2026').length;
    el('mock-papers').textContent+=' · '+mockPapers.length;
    el('unconfirmed').textContent+=' · '+unknown;
    el('question-links').hidden=false;
    const singles=all.filter(group=>group.length===1 && !isPaper(group[0])).length;
    el('counts').textContent=items.length+' entries ('+papers+' past-paper parts and '+(items.length-papers)+' PMT parts). '+
      (items.length-all.length)+' confirmed copies grouped · '+all.length+' groups · '+singles+' single-source PMT groups · '+unknown+' awaiting source confirmation. '+
      lessons.size+' lesson sets · '+picks.length+' selected parts · '+picks.reduce((total,r)=>total+r.score,0)+' marks.';
    let current=1,hits=all;
    function showSet(set,objective) {
      const box=el('set-info');
      box.replaceChildren();
      box.hidden=!set;
      if(!set && objective) {
        for(const [id,lesson] of lessons) {
          if(!lesson.syllabus.includes(objective))continue;
          if(box.hidden)append(box,'span','Syllabus '+objective+' · Lesson sets');
          box.hidden=false;
          append(box,'a',lesson.name+' ↗').href='?lesson='+id;
        }
      }
      if(!set)return;
      append(box,'a','← Lesson '+set.name).href=set.href;
      append(box,'span','Syllabus '+set.syllabus.join(' / '));
      append(box,'strong','Full set · '+set.order.size+' questions · '+set.marks+' marks');
    }
    function matches(r,f) {
      if (f.topic && (f.skill ? !assessed(r).includes(f.skill) : String(r.topic)!==f.topic)) return false;
      if (f.marks && String(r.score)!==f.marks) return false;
      if (f.year && year(r)!==f.year) return false;
      if (f.session && f.session!==(origin(r)[0]||'unknown')) return false;
      if (f.paper && (!code(r).startsWith(f.paper) || (f.examNumber && !isPaper(r)))) return false;
      if (f.source==='papers' && !isPaper(r)) return false;
      if (f.source==='assigned' && !assigned.has(r.id)) return false;
      if ((f.source==='pmt'||f.source==='unmatched') && isPaper(r)) return false;
      if (f.q && !f.number?.(r)) return false;
      return f.tests.every(test=>test(r,words.get(r.id),scope.get(root.get(r.id))));
    }
    function apply() {
      const f=Object.fromEntries(new FormData(form));
      const active=Object.entries(f).filter(([name,value])=>value && name!=='lesson' && name!=='find').length;
      el('more-filters').textContent='Filters · 筛选'+(active?' ('+active+')':'');
      f.skill = f.topic.startsWith('skill-') ? Number(f.topic.slice(6)) : null;
      f.q = f.q.trim();
      f.number = questionNumber(f.q);
      let query=normal(f.find).trim();
      // A bare classroom number opens its set. A PMT reference still requires PMT.
      if (/^\d+\.\d+$/.test(query))query=(lessons.has(query)?'lesson':'syllabus')+query;
      const lesson=query.match(/^(?:lesson|课时|课次)\s*(\d+\.\d+)$/)?.[1];
      const objective=query.match(/^(?:syllabus|考纲)\s*(\d+\.\d+)$/)?.[1];
      // Separate paper and question fields follow the same numbering rule.
      // An explicitly selected PMT collection keeps its own numbering.
      f.examNumber = (!!f.q || /\bq\s*\d/.test(query)) && !['pmt','unmatched'].includes(f.source)
        && !/\bpmt|^\d+(?:\.\d+)?(?:q|-)\d/.test(query);
      f.tests = searchTests(query,keywords,f.examNumber);
      const set=lessons.get(f.lesson || lesson);
      showSet(set,objective);
      showChoices(query);
      hits=[];
      const selected=set ? Array.from(set.order.keys(),key=>groups.get(key)) : f.source==='assigned' ? pickedGroups : all;
      for(const group of selected){
        if (f.source==='overlap' && group.length<2) continue;
        if (f.source==='unmatched' && group.length>1) continue;
        if (f.source==='notes' && !group.some(r=>r.note||r.withdrawn)) continue;
        const choice=set && byId.get(set.order.get(root.get(group[0].id)));
        const first=choice && matches(choice,f) ? choice : group.find(r=>matches(r,f));
        if(first)hits.push([first,...group.filter(r=>r!==first)]);
      }
      current=Math.max(1,Math.min(current,Math.ceil(hits.length/limit)));
      render();
    }
    function chooseTag(tag) {
      el('find').value=tag;
      current=1;apply();writeUrl(true);
      const active=document.querySelector('#tag-choices [aria-pressed=true]') || form.querySelector('[type=submit]');
      active.focus({preventScroll:true});
      form.scrollIntoView({block:'nearest'});
    }
    function showChoices(query) {
      const box=el('tag-choices'), key=term(query);
      const keys=keywords.get(key);
      const active=keys?.size===1 ? [...keys][0] : null;
      const choices=active ? alternatives.get(active) : keys;
      box.replaceChildren();
      box.hidden=!(choices?.size>1);
      if(box.hidden)return;
      append(box,'span','Meaning · 考点');
      for(const tag of choices) {
        const btn=append(box,'button',tagTitle(tag,searchTags[tag]));
        btn.type='button';
        btn.setAttribute('aria-pressed',String(tag===active));
        btn.onclick=()=>chooseTag(tag);
      }
    }
    function addSource(container,r){
      const div=append(container,'div','');
      const title=append(div,'strong',sourceName(r));
      if (!isPaper(r))append(title,'small',paperName(r));
      if (r.originStatus)append(title,'small',({
        ambiguous:'Multiple possible papers · 多卷同题',
        unverified:'Paper not verified · 缺原卷佐证',
        unattributed:'No paper identified · 未标原卷'
      })[r.originStatus]);
      for (const src of r.originCandidates || []) {
        append(title,'small',paperName({src})+' Q'+r.originQuestion+' ('+src+')');
      }
      if (year(r) && +year(r)<=2022)append(title,'small','Earlier syllabus · 旧制');
      const link=(doc,page,title,cls)=>{
        const a=append(div,'a',title+' p. '+page,cls);
        a.href=doc+'#page='+page;
        a.target='_blank';a.rel='noopener';
        a.setAttribute('aria-label',sourceName(r)+' · '+a.textContent);
      };
      const [qp,ms]=sources[r.src];
      if(r.start)link(qp,r.start,'Start','start');
      link(qp,r.page,'Question','question');
      if(r.answer)link(ms,r.answer,r.withdrawn?'Notice':'Answer',r.withdrawn?'warn':'answer');
      else if(!r.note || isPaper(r))append(div,'small','Mark scheme pending');
      const report = reports[r.src.slice(0,3)];
      const page = report?.components[code(r)]?.questions[r.q];
      if (page) link(report.path,page,'Report','report');
      if (r.note)append(div,'p',r.note);
      if (r.guidance) {
        const details=append(div,'details','');
        details.open=hits.length===1 && new URLSearchParams(location.search).get('guide')==='1';
        append(details,'summary','Classroom guide · 教师参考');
        append(details,'p',r.guidance);
      }
    }
    function render(){
      const start=(current-1)*limit;
      const pages=Math.ceil(hits.length/limit);
      el('total').textContent=hits.length ? (start+1)+'–'+Math.min(start+limit,hits.length)+' of '+hits.length+' results' : 'No matches';
      const selected=el('source').value==='assigned';
      if (hits.length && (selected || el('lesson').value)) {
        const marks=hits.reduce((total,[r])=>total+r.score,0);
        el('total').textContent+=' · '+marks+(marks===1?' mark':' marks');
      } else if (hits.length) el('total').textContent+=' · Matches grouped';
      el('position').textContent=(pages?current:0)+' / '+pages;
      el('prev').disabled=current===1;
      el('next').disabled=current>=pages;
      el('more').disabled=current>=pages;
      document.querySelector('.bottom').hidden=hits.length===0;
      el('rows').replaceChildren();
      if(!hits.length) {
        const msg=append(el('rows'),'div','No match for these filters. Try a broader topic or ','empty');
        const reset=append(msg,'button','Clear filters');
        reset.onclick=()=>form.reset();
      }
      for(const group of hits.slice(start,start+limit)){
        const r=group[0];
        const row=el('entry').content.cloneNode(true);
        row.querySelector('.label').textContent=assessed(r).map(n=>'Topic '+n).join(' · ');
        if (selected && !el('lesson').value) {
          for (const id of assigned.get(r.id)) {
            append(row.querySelector('.result-meta'),'a','Lesson '+id+' ↗','lesson-ref').href='?lesson='+id;
          }
        }
        row.querySelector('h2').textContent=r.skill;
        const tags=row.querySelector('.tags');
        const query=term(el('find').value);
        const relevant=tag=>query && [tag,...searchTags[tag]].some(word=>term(word).includes(query) || query.includes(term(word)));
        const sorted=[...r.tags].sort((a,b)=>Number(relevant(b))-Number(relevant(a)));
        for(const tag of sorted){
          const chip=append(tags,'button',tag+' · '+searchTags[tag][0]);
          chip.type='button';
          chip.onclick=()=>chooseTag(tag);
        }
        if(sorted.length>3) {
          const expand=append(tags,'button','+'+(sorted.length-3),'expand');
          expand.setAttribute('aria-label','Show all tags');
          expand.onclick=()=>{tags.classList.add('expanded');expand.remove();};
        }
        const badges=row.querySelector('.badges');
        if(group.some(r=>r.withdrawn)) append(badges,'span','Withdrawn','warn');
        else append(badges,'span',r.score+(r.score===1?' mark':' marks'));
        if(group.length>1)append(badges,'span',group.length+' sources · 同题','match');
        if(group.some(r=>r.note))append(badges,'span','Source note','warn');
        for (const r of group) addSource(row.querySelector('.refs'),r);
        el('rows').append(row);
      }
    }
    function writeUrl(push){
      const url=new URL(location);
      const fields = Object.fromEntries(new FormData(form));
      for (const [key,value] of Object.entries(fields)){
        if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
      }
      if(current>1)url.searchParams.set('page',current);else url.searchParams.delete('page');
      if(url.href!==location.href)history[push?'pushState':'replaceState'](null,'',url);
    }
    function readUrl() {
      const params=new URL(location).searchParams;
      for(const field of form.elements){
        if(!field.name)continue;
        field.value=params.get(field.name)||'';
        if(field.selectedIndex===-1)field.selectedIndex=0;
      }
      current=parseInt(params.get('page'),10)||1;
      apply();
    }
    function turn(by){
      current+=by;
      writeUrl(true);render();
      el('results').scrollIntoView({block:'start'});
    }
    el('prev').onclick=()=>turn(-1);
    el('next').onclick=el('more').onclick=()=>turn(1);
    el('more-filters').onclick=ev=>{
      const btn=ev.currentTarget;
      btn.setAttribute('aria-expanded',String(btn.getAttribute('aria-expanded')!=='true'));
    };
    form.addEventListener('submit',ev=>{ev.preventDefault();current=1;apply();writeUrl(true);el('results').scrollIntoView();});
    form.addEventListener('reset',ev=>{
      ev.preventDefault();
      for(const field of form.elements)if(field.name)field.value='';
      current=1;apply();writeUrl(true);
    });
    form.addEventListener('input',ev=>{current=1;apply();writeUrl(ev.target.tagName==='SELECT');});
    window.addEventListener('popstate',readUrl);
    form.hidden=false;
    readUrl();
  }
  async function load(name) {
    const response=await fetch('resources/'+name+'.json');
    if(!response.ok)throw new Error('Index unavailable');
    return response.json();
  }
  window.questionIndexReady=load('question-index');
  Promise.all([window.questionIndexReady,load('teaching-coverage')]).then(initialise).catch(()=>{
    el('total').textContent='Index unavailable. Refresh this page and unlock the classroom again. ';
    append(el('total'),'a','Browse past papers →').href='past-papers.html';
  });
})();
