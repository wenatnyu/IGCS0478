(function labs(){
  'use strict';
  const $=id=>document.getElementById(id);
  const all=(q,root=document)=>[...root.querySelectorAll(q)];
  const tabs=all('#lab-list a'), picker=$('lab-menu');
  const names=tabs.map(t=>t.hash.slice(1));
  let active=-1;
  tabs.forEach((tab,i)=>picker.add(new Option(`${tab.dataset.chapter} · ${tab.textContent}`, names[i])));
  function render(){
    const i=Math.max(0,names.indexOf(location.hash.slice(1)));
    const tab=tabs[i], n=tab.dataset.chapter;
    const navigating=active>=0;
    if(active!==i && active>=0) $(names[active]).dispatchEvent(new Event('deactivate'));
    active=i;
    tabs.forEach((t,j)=>{
      $(names[j]).hidden=i!==j;
      if(i===j)t.setAttribute('aria-current','page');
      else t.removeAttribute('aria-current');
    });
    picker.value=names[i];
    $('active-lab').textContent=tab.textContent;
    document.title=tab.textContent+' · Interactive labs · IGCS0478';
    $('lab-meta').textContent='Interactive labs  /  Topic '+n;
    $('lab-home').href=tab.dataset.hub;
    $('lab-quiz').href='study.html?topic='+n+'&mode=check';
    $('prev-lab').disabled=i===0;
    $('next-lab').disabled=i===tabs.length-1;
    if(navigating) $('active-lab').focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }
  // The browser applies the initial fragment after deferred scripts run.
  addEventListener('load',()=>{ if(location.hash) window.scrollTo(0,0); });
  document.querySelector('.skip').onclick=e=>{
    e.preventDefault();
    $('active-lab').focus();
  };
  addEventListener('hashchange',render);
  tabs.forEach(t=>t.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    if(location.hash!==t.hash)history.pushState(null,'',t.hash);
    render();
  }));
  picker.onchange=()=>{history.pushState(null,'','#'+picker.value);render()};
  $('prev-lab').onclick=()=>tabs[active-1].click();
  $('next-lab').onclick=()=>tabs[active+1].click();
  function focus(on){
    document.body.classList.toggle('lab-focus',on);
    $('lab-focus').textContent=on?'Exit presentation':'Present';
    $('lab-focus').setAttribute('aria-pressed',on);
    if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    window.scrollTo(0,0);
  }
  $('lab-focus').onclick=()=>{
    const on=!document.body.classList.contains('lab-focus');
    focus(on);
    if(on)document.documentElement.requestFullscreen?.().catch(()=>{/* In-page focus is already active. */});
  };
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)focus(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.body.classList.contains('lab-focus'))focus(false);
  });
  $('sql-text').onkeydown=e=>{
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('run-sql').requestSubmit()}
  };
  render();

  function table(labels, rows, highlight, interactive=false){
    return '<table><thead><tr>'+labels.map(s=>`<th scope="col">${s}</th>`).join('')+'</tr></thead><tbody>'+
      rows.map((row,i)=>`<tr ${i===highlight?'class="live"':''}>${row.map((cell,j)=>
        `<td>${!j&&interactive?`<button aria-label="Use inputs ${row.slice(0,3).join('')}" data-row="${i}">${cell}</button>`:cell}</td>`).join('')}</tr>`).join('')+'</tbody></table>';
  }

  // The same timeline drives the algorithms and the pseudocode trace.
  function stepper(id, paint){
    const root=$(id), range=root.querySelector('input[type=range]');
    const buttons=all('[data-step]',root);
    let frames=[], index=0;
    function show(to){
      const end=frames.length-1;
      index=Math.max(0,Math.min(end,to));
      buttons.forEach(btn=>{btn.disabled=['start','prev'].includes(btn.dataset.step)?index===0:index===end});
      if(range){range.max=end;range.value=index}
      paint(frames[index],index,end);
    }
    buttons.forEach(btn=>btn.onclick=()=>show({start:0,prev:index-1,next:index+1,end:frames.length-1}[btn.dataset.step]));
    if(range)range.oninput=()=>show(+range.value);
    return list=>{frames=list;show(0)};
  }
  function values(field,maxLength,max){
    const items=field.value.trim().split(/\s*,\s*|\s+/);
    if(items.length<2||items.length>maxLength||items.some(t=>!/^\d+$/.test(t)||Number(t)>max)){
      field.setCustomValidity(`Enter 2–${maxLength} whole numbers from 0 to ${max}, separated by commas or spaces.`);
      field.reportValidity();
      return null;
    }
    return items.map(Number);
  }
  // Discard the old result as soon as the student starts editing its inputs.
  function pending(id){
    const isTrace=id==='pseudocode';
    all('.step-controls button,.step-controls input,#predict input,#predict button',$(id))
      .forEach(el=>{el.disabled=true});
    if(isTrace){
      $('predict').reset();
      currentTrace=()=>{};
      for(const key of ['trace','program','prediction-note','iteration']) $(key).replaceChildren();
      $('trace-note').textContent='Load the scores to trace this program.';
    }else{
      $('bars').replaceChildren();
      $('stage-count').textContent='';
      $('stage-note').textContent='Load the list to start this algorithm.';
    }
  }
  for(const id of ['algo-list','target','trace-values'])$(id).oninput=()=>{
    $(id).setCustomValidity('');
    pending(id==='trace-values'?'pseudocode':'algorithm');
  };
  let algorithm='sort';
  const loadAlgorithm=stepper('algorithm',({items,hot,done,note},i,last)=>{
    $('bars').innerHTML=items.map((value,j)=>`<div class="${hot.includes(j)?'comparing':done.includes(j)?'settled':''}">
      <b>${value}</b><div style="height:${Math.max(2,value*80/Math.max(1,...items))}%"></div><small>${j+1}</small></div>`).join('');
    $('stage-note').textContent=note;
    $('stage-count').textContent=`Step ${i} of ${last}`;
  });
  function algorithmSteps(){
    const a=values($('algo-list'),10,99);
    if(!a)return;
    const frames=[], sorted=[];
    const record=(note,hot=[],done=sorted)=>frames.push({items:a.slice(),hot,done:done.slice(),note});
    if(algorithm==='sort'){
      const full=$('sort-range').value==='full';
      record(full
        ? 'Compare all adjacent pairs on every pass. Stop after a pass with no swaps.'
        : 'Skip the sorted tail. Stop when one item remains or a pass makes no swaps.');
      let pass=0, comparisons=0, end=a.length-1;
      while(end>0){
        pass++;
        let changed=false;
        for(let i=0;i<end;i++){
          const x=a[i],y=a[i+1];
          const count=`Pass ${pass} · Comparison ${++comparisons}`;
          record(`${count} · ${x} ${x>y?'>':'≤'} ${y}. ${x>y?'Swap this pair.':'Keep this order.'}`,[i,i+1]);
          if(x>y){
            [a[i],a[i+1]]=[y,x];changed=true;
            record(`${count} · ${y} now precedes ${x}.`,[i,i+1]);
          }
        }
        if(!changed)break;
        const settled=a.length-pass;
        sorted.push(settled);
        if(!full)end--;
        if(end>0)record(`Pass ${pass} complete · ${a[settled]} is in place. Next pass checks positions 1–${end+1}.`);
      }
      const reason=end===0?'One item remains.':'No swaps on the last pass.';
      record(`Sorted · ${pass} ${pass===1?'pass':'passes'} · ${comparisons} comparison${comparisons===1?'':'s'}. ${reason}`,[],a.map((_,j)=>j));
    }else{
      const goal=Number($('target').value);
      record(`Find the first ${goal}. Positions start at 1.`);
      for(let i=0;i<a.length;i++){
        const match=a[i]===goal;
        record(match?`Found ${goal} at position ${i+1} after ${i+1} comparison${i?'s':''}.`:`Position ${i+1} · ${a[i]} ≠ ${goal}.`,[i]);
        if(match)break;
        if(i===a.length-1)record(`All ${a.length} positions checked. ${goal} is absent.`);
      }
    }
    $('algorithm').querySelector('input[type=range]').disabled=false;
    loadAlgorithm(frames);
  }
  $('algo-form').onsubmit=e=>{e.preventDefault();algorithmSteps()};
  $('sort-range').onchange=()=>{pending('algorithm');$('algo-form').requestSubmit()};
  all('[data-algo]').forEach(btn=>btn.onclick=()=>{
    pending('algorithm');
    algorithm=btn.dataset.algo;$('seek').hidden=algorithm!=='search';
    $('pass-range').hidden=algorithm!=='sort';
    $('algo-lesson').hash=algorithm==='sort'?'bubble-lab':'step-12';
    $('target').disabled=algorithm!=='search';
    all('[data-algo]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
    $('algo-form').requestSubmit();
  });
  $('target').disabled=true;
  algorithmSteps();

  let language='pseudo', output, currentTrace;
  const loadTrace=stepper('pseudocode',(state,i,last)=>{
    currentTrace=()=>{
      const {name,kind,a,rows}=state, python=language==='python';
      const value=python?'scores[i]':'Scores[i]';
      const start=kind===2?(python?'scores[0]':'Scores[1]'):'0';
      const cond=kind===1?`${value} >= 50`:`${value} > ${name}`;
      const update=kind===2?value:`${name} + ${kind===1?1:value}`;
      const code=python?[`${name} = ${start}`, 'for i in range(len(scores)):',...(kind?[`    if ${cond}:`]:[]),
        (kind?'        ':'    ')+`${name} = ${update}`,`print(${name})`]:
        [`${name} ← ${start}`,`FOR i ← 1 TO ${a.length}`,...(kind?[`    IF ${cond} THEN`]:[]),
        (kind?'        ':'    ')+`${name} ← ${update}`,...(kind?['    ENDIF']:[]),'NEXT i',`OUTPUT ${name}`];
      $('program').textContent=(python?`scores = [${a.join(', ')}]`:`// Scores[1:${a.length}] = [${a.join(', ')}]`)+ '\n'+code.join('\n');
      $('iteration').textContent=`${i} / ${last} iterations`;
      const columns=['i',value,...(kind?['Test']:[]),name];
      $('trace').innerHTML=table(columns,rows.map((r,j)=>[j+(python?0:1),a[j],...(kind?[r.take?'TRUE':'FALSE']:[]),r.after]),i-1);
      const r=rows[i-1];
      $('trace-note').textContent=i?(r.take?(r.before===r.after?`${name} stays at ${r.after}.`:`${name} changes from ${r.before} to ${r.after}.`):`Condition false. ${name} stays at ${r.after}.`)+(i===last?` Output ${r.after}.`:''):
        `${name} starts at ${kind===2?a[0]:0}. Step through one iteration at a time.`;
    };
    currentTrace();
  });
  function traceSteps(){
    const a=values($('trace-values'),8,100);
    if(!a)return;
    const kind=$('routine').selectedIndex, name=['Total','Count','Highest'][kind];
    let result=kind===2?a[0]:0;
    const rows=a.map(v=>{
      const before=result, take=kind===0||(kind===1?v>=50:v>result);
      if(take)result=kind===2?v:result+(kind===1?1:v);
      return {before,take,after:result};
    });
    output=result;
    all('#predict input,#predict button').forEach(el=>{el.disabled=false});
    $('prediction-note').textContent='';$('predict').reset();
    loadTrace(Array.from({length:a.length+1},(_,i)=>({name,kind,a,rows:rows.slice(0,i)})));
  }
  $('trace-form').onsubmit=e=>{e.preventDefault();traceSteps()};
  $('routine').onchange=()=>{pending('pseudocode');traceSteps()};
  all('[data-lang]').forEach(b=>b.onclick=()=>{
    language=b.dataset.lang;all('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',el===b));currentTrace();
  });
  $('predict').onsubmit=e=>{
    e.preventDefault();
    $('prediction-note').textContent=Number(e.target.querySelector('input').value)===output?
      `Correct. The loop outputs ${output}.`:'Check the starting value and the last updated row. Step through the loop and try again.';
  };
  $('predict').oninput=()=>$('prediction-note').textContent='';
  traceSteps();

  // Each gate maps the selected inputs to both its circuit label and its table column.
  const gates={AND:(x,y)=>x&y,OR:(x,y)=>x|y,XOR:(x,y)=>x^y,NOT:x=>1-x,NAND:(x,y)=>1-(x&y),NOR:(x,y)=>1-(x|y)};
  const bits=i=>[(i>>2)&1,(i>>1)&1,i&1];
  const bitButtons=all('#switches button');
  let input=5;
  function gateShape(g,x,y){
    const inverse=['NAND','NOR','NOT'].includes(g);
    const and=g.endsWith('AND');
    const outline=g==='NOT'?'M0 -29L63 0 0 29Z':and?'M0 -29H32A29 29 0 0 1 32 29H0Z':'M0 -29Q17 0 0 29Q46 29 63 0Q46 -29 0 -29Z';
    return `<g transform="translate(${x} ${y})"><path class="gate" d="${outline}"/>
      ${g==='XOR'?'<path d="M-7 -29Q10 0 -7 29"/>':''}
      ${inverse?`<circle class="gate" cx="${and?67:69}" cy="0" r="6"/>`:''}
      <text x="29" y="-42" text-anchor="middle">${g}</text></g>`;
  }
  function logic(){
    const g=$('gate1').value,h=$('gate2').value;
    const rows=Array.from({length:8},(_,i)=>{
      const [a,b,c]=bits(i),p=gates[g](a,b);return [a,b,c,p,gates[h](p,c)];
    });
    const [a,b,c,p,x]=rows[input];
    const wire=(v,d)=>`<path class="wire v${v}" d="${d}"/>`;
    const text=(s,u,v)=>`<text x="${u}" y="${v}">${s}</text>`;
    $('circuit').innerHTML=`<svg viewBox="0 0 495 205" aria-hidden="true">
      ${text('A '+a,8,63)}${wire(a,g==='NOT'?'M48 58H67V73H94':'M48 58H107')}
      ${g==='NOT'?'':text('B '+b,8,93)+wire(b,'M48 88H107')}
      ${wire(p,h==='NOT'?'M151 73H235V120H317':'M151 73H235V105H327')}${text('P '+p,182,60)}
      ${h==='NOT'?'':text('C '+c,8,179)+wire(c,'M48 174H234V135H328')}
      ${wire(x,'M374 120H441')}${text('X '+x,450,125)}
      ${gateShape(g,94,73)}${gateShape(h,315,120)}</svg>`;
    bitButtons.forEach((btn,i)=>{
      btn.setAttribute('aria-pressed',!!rows[input][i]);
      btn.textContent='ABC'[i]+' = '+rows[input][i];
    });
    const left=g==='NOT'?'NOT A':`A ${g} B`;
    $('expression').textContent=`P = ${left} = ${p}   ·   X = ${h==='NOT'?'NOT P':'P '+h+' C'} = ${x}`;
    $('gate-table').innerHTML=table(['A','B','C','P','X'],rows,input,true);
    return rows;
  }
  for(const id of ['gate1','gate2']){
    Object.keys(gates).forEach(key=>$(id).add(new Option(key,key)));
    $(id).onchange=()=>{$('gate-feedback').textContent='';logic()};
  }
  $('gate1').value='OR';$('gate2').value='AND';
  bitButtons.forEach((btn,i)=>btn.onclick=()=>{input^=4>>i;logic()});
  $('gate-table').onclick=e=>{
    const row=e.target.closest('tbody tr');
    if(row){
      const hadFocus=e.target.matches('button');
      input=row.sectionRowIndex;logic();
      if(hadFocus)$('gate-table').querySelector('.live button').focus({preventScroll:true});
    }
  };
  $('check-gates').onclick=()=>{
    const failed=logic().find(([a,b,c,p,x])=>((a^b)&c)!==x);
    $('gate-feedback').textContent=failed?`Try ABC = ${failed.slice(0,3).join('')}. X should be ${1-failed[4]}.`:'Correct on all eight rows.';
  };
  logic();

  // The teacher can hide the prompt before the board is shared. Nothing is saved.
  const bank=JSON.parse($('word-bank').textContent);
  const board=$('board'),ctx=board.getContext('2d');
  const strokes=[];
  let line=null, deck=[],team=0,scores=[0,0],seconds=60,clock=null;
  function redraw(){
    ctx.clearRect(0,0,board.width,board.height);
    ctx.strokeStyle='#233564';ctx.lineWidth=6;ctx.lineCap=ctx.lineJoin='round';
    for(const stroke of strokes){
      ctx.beginPath();ctx.moveTo(...stroke[0]);for(const pair of stroke)ctx.lineTo(...pair);ctx.stroke();
    }
  }
  function point(event){
    const box=board.getBoundingClientRect();
    return [(event.clientX-box.left)*board.width/box.width,(event.clientY-box.top)*board.height/box.height];
  }
  board.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    board.setPointerCapture(e.pointerId);line=[point(e)];strokes.push(line);redraw();
  };
  board.onpointermove=e=>{if(line&&e.isPrimary){line.push(point(e));redraw()}};
  board.onlostpointercapture=()=>{line=null};
  $('undo').onclick=()=>{strokes.pop();redraw()};
  $('erase').onclick=()=>{strokes.length=0;redraw()};
  function pause(){
    clearInterval(clock);clock=null;
    $('timer-toggle').textContent=seconds===60?'Start timer':seconds?'Resume':'Time up';
  }
  function hide(){
    pause();$('draw-card').open=false;$('draw-hint').open=false;
  }
  $('internet').addEventListener('deactivate',hide);
  $('lab-focus').addEventListener('click',hide);
  $('timer-toggle').onclick=()=>{
    if(clock){pause();return}
    $('draw-card').open=false;
    $('timer-toggle').textContent='Pause';
    const end=Date.now()+seconds*1000;
    clock=setInterval(()=>{
      seconds=Math.max(0,Math.ceil((end-Date.now())/1000));
      $('timer').textContent=seconds===60?'01:00':'00:'+String(seconds).padStart(2,'0');
      if(!seconds){pause();$('timer-toggle').disabled=true}
    },250);
  };
  function deal(){
    hide();seconds=60;$('timer').textContent='01:00';$('timer-toggle').disabled=false;pause();
    if(!deck.length)deck=bank.filter(c=>$('category').selectedIndex===0||c.topic===$('category').value);
    const [card]=deck.splice(Math.floor(Math.random()*deck.length),1);
    $('deck-left').textContent=deck.length+' left';
    $('draw-word').textContent=card.answer;
    $('draw-idea').textContent=card.ideas.join(' ');
    $('draw-hint').querySelector('p').textContent=card.hint;
    $('draw-turn').textContent='Team '+'AB'[team];
    $('draw-score').textContent=`A  ${scores[0]}    ·    B  ${scores[1]}`;
    $('erase').click();
  }
  $('category').onchange=()=>{deck=[];deal()};
  $('draw-skip').onclick=()=>{team=1-team;deal()};
  $('draw-point').onclick=()=>{scores[team]++;team=1-team;deal()};
  $('draw-reset').onclick=()=>{deck=[];team=0;scores=[0,0];deal()};
  deal();
})();
