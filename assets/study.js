(function startStudy(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;');
  const num = n => String(n).padStart(2,'0');
  const icons = {
    shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c2-2 3-3 5-3h2m-3-3 3 3-3 3',
    reverse:'M3 8h18l-4-4M21 16H3l4 4',
    prev:'M20 12H4m6-6-6 6 6 6',
    next:'M4 12h16m-6-6 6 6-6 6',
    turn:'M4 5v6h6M4 11a8 8 0 1 1 1 5',
    tick:'m4 12 5 5L20 6'
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  const store = window.StudyProgress;
  const activity = $('activity');
  const studyLink = (n, view = 'cards', args = {}) => {
    const params = new URLSearchParams({topic:n});
    if (view !== 'cards') params.set('mode', view);
    for (const [k,v] of Object.entries(args)) params.set(k,v);
    return 'study.html?' + params;
  };
  const link = (href, content, cls = '') => `<a href="${esc(href)}" class="${cls}">${content}</a>`;
  const button = (action, label, cls = '') =>
    `<button type="button" data-action="${action}" class="${cls}">${label}</button>`;
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  let index, cards, checks, topic, chapter, mode, terms, deck, position, reverse, back, filter;
  let round, current, selected, points, retry;
  const quizList = n => Object.entries(index[n].questions);
  const quickList = n => checks[n].map((q, i) => ['quick-' + (i + 1), q]);
  const missed = (list, progress) => list.filter(([id]) => {
    const mark = progress.marks[id];
    return mark && mark.score < mark.max;
  });
  const needReview = state => terms.filter(term => state.cards[term] === 'review');
  function summary(n) {
    const state = store.read(n);
    const quick = missed(quickList(n), state), quiz = missed(quizList(n), state);
    return {state, quick, quiz, total: quick.length + quiz.length};
  }
  function refreshNavigation() {
    const nav = [], options = [];
    let mistakes = 0;
    for (const [n, ch] of Object.entries(index)) {
      const {total} = summary(n);
      if (n === topic) mistakes = total;
      if (n === '1' || n === '7') nav.push(`<h3>Paper ${n === '1' ? 1 : 2}</h3>`);
      nav.push(`<a href="${esc(studyLink(n, mode))}" ${topic === n ? 'aria-current="page"' : ''}
        class="${n > 6 ? 'p2' : ''}"><small>${num(n)}</small><span>${esc(ch.title)}</span>
        ${total ? `<span class="count" aria-label="${total} mistakes">${total}</span>` : ''}</a>`);
      options.push(`<option value="${n}">${num(n)} · ${esc(ch.title)}${total ? ` (${total} to retry)` : ''}</option>`);
    }
    $('topics').innerHTML = nav.join('');
    $('switch').innerHTML = options.join('');
    $('switch').value = topic;
    $('missed').hidden = !mistakes;
    $('missed').textContent = mistakes;
    $('notice').hidden = store.durable();
    $('save-note').hidden = !store.durable();
  }

  function openView(focus = false) {
    const params = new URLSearchParams(location.search);
    mode = ['check','mistakes'].includes(params.get('mode')) ? params.get('mode') : 'cards';
    topic = params.get('topic');
    if (!Object.hasOwn(index, topic)) {
      // "My mistakes" from the home page opens the first topic that needs work.
      topic = mode === 'mistakes' ? Object.keys(index).find(n => summary(n).total) : null;
      topic ||= '1';
    }
    chapter = index[topic];
    terms = Object.keys(cards[topic]);
    $('room').classList.toggle('second', topic > 6);
    $('eyebrow').textContent = `Paper ${topic > 6 ? 2 : 1}  /  Topic ${num(topic)}`;
    $('title').textContent = chapter.title;
    $('quiz').href = chapter.quiz;
    $('chapter').href = chapter.overview;
    $('glossary').href = chapter.glossary;
    $('exam').href = 'question-index.html?topic=' + topic;
    $('clear-topic').textContent = 'Clear Topic ' + topic;
    $('manage').open = params.get('manage') === '1';
    if ($('manage').open) requestAnimationFrame(() => $('manage').scrollIntoView({block:'center'}));
    for (const el of document.querySelectorAll('.modes [data-mode]')) {
      el.href = studyLink(topic, el.id);
      if (el.id === mode) el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    }
    document.title = `${{cards:'Flashcards',check:'5-question check',mistakes:'My mistakes'}[mode]} · Topic ${topic} · IGCS0478`;
    refreshNavigation();
    if (mode === 'cards') {
      reverse = params.get('reverse') === '1';
      filter = ['new','review','known'].includes(params.get('filter')) ? params.get('filter') : 'all';
      startDeck(params.get('term'));
    } else if (mode === 'check') {
      retry = params.get('retry') === '1';
      const list = retry ? summary(topic).quick : quickList(topic);
      const first = list.findIndex(([id]) => id === params.get('question'));
      round = first > 0 ? [...list.slice(first), ...list.slice(0,first)] : list;
      current = points = 0;
      selected = null;
      showCheck();
    } else showMistakes();
    if (focus) {
      $('title').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  function navigate(href) {
    history.pushState(null,'',href);
    openView(true);
  }

  // Each term is its own key. Adding or reordering cards cannot transfer mastery.
  function startDeck(term = null) {
    const state = store.read(topic).cards;
    deck = terms.filter(t => filter === 'all' || (state[t] || 'new') === filter);
    position = deck.indexOf(term);
    if (position < 0) position = Math.max(0, deck.findIndex(t => !state[t]));
    back = false;
    showCards();
  }
  function move(delta) {
    position = (position + delta + deck.length) % deck.length;
    back = false;
    showCards('flip');
  }
  function rate(value) {
    const term = deck[position];
    store.rate(topic, term, value);
    refreshNavigation();
    $('announcement').textContent = `${term} · ${value === 'known' ? 'Known' : 'Review again'}`;
    if (filter !== 'all' && value !== filter) {
      deck.splice(position, 1);
      position = position % (deck.length || 1);
      back = false;
      showCards('flip');
      return;
    }
    const states = store.read(topic).cards;
    const next = [...deck.slice(position+1), ...deck.slice(0,position)].find(t => !states[t]);
    if (next) position = deck.indexOf(next) - 1;
    move(1);
  }
  function showCards(focus) {
    const state = store.read(topic);
    const known = terms.filter(t => state.cards[t] === 'known').length;
    const review = needReview(state).length;
    const fresh = terms.length - known - review;
    const sizes = {all:terms.length, new:fresh, review, known};
    const filters = Object.entries({all:'All cards', new:'New', review:'Review', known:'Known'})
      .map(([key,name]) => `<option value="${key}" ${filter === key ? 'selected' : ''}>${name} · ${sizes[key]}</option>`).join('');
    const toolbar = `<div class="row"><div class="controls">
      <select id="filter" aria-label="Choose cards">${filters}</select>
      <button data-action="shuffle" aria-label="Shuffle deck">${icon('shuffle')} <span class="words">Shuffle</span></button>
      <button data-action="reverse" aria-pressed="${reverse}" aria-label="Show definition first">${icon('reverse')} <span class="words">Definition first</span></button>
      </div><div class="number">${deck.length ? `<span class="words">Card </span>${position+1} / ${deck.length}` : ''}</div></div>`;
    const stats = `<section class="progress" aria-label="Card progress">
      <div class="row"><div class="marks"><span><i class="learned"></i>${known} known</span>
      <span><i class="needs"></i>${review} to review</span><span><i></i>${fresh} new</span></div>
      <span class="number">${Math.round(100*known/terms.length)}% known</span></div>
      <div class="track" aria-hidden="true"><span class="learned" style="width:${100*known/terms.length}%"></span><span class="needs" style="width:${100*review/terms.length}%"></span></div>
      ${fresh ? '' : `<div class="buttons">${review ? link(studyLink(topic,'cards',{filter:'review'}),'Review flagged cards','button') : '<b>All cards marked as known.</b>'}
      ${link(studyLink(topic,'check'),'Try 5 questions →','button primary')}</div>`}
      </section>`;
    if (!deck.length) {
      $('glossary').href = chapter.glossary;
      activity.innerHTML = toolbar + `<div class="panel"><h2>${{known:'No known cards yet',review:'No cards left to review',new:'No new cards left'}[filter]}</h2>
        <p>${filter === 'review' ? 'Mark a card “Review again” to add it here.' : 'Open all cards to keep practising.'}</p>
        ${link(studyLink(topic),'All cards','button')}</div>` + stats;
      $('filter').focus({preventScroll:true});
      return;
    }
    const term = deck[position], [zh, meaning] = cards[topic][term];
    $('glossary').href = chapter.glossary + '?' + new URLSearchParams({term});
    const word = `<span class="front">${esc(term)}</span>`;
    const definition = `<span class="meaning">${esc(meaning)}</span>`;
    const diagram = topic === '10' ? $('gate-' + term)?.innerHTML || '' : '';
    const content = back ? `${word}<span class="translation" lang="zh">${esc(zh)}</span>${diagram}${definition}` : reverse ? definition : word;
    const status = {new:'New',known:'Known',review:'Review'}[state.cards[term] || 'new'];
    activity.innerHTML = toolbar + `<button id="flip" data-action="flip" class="flip ${back?'back':''}" aria-pressed="${back}">
      <span class="rail"><span class="face">${back ? 'Answer' : reverse ? 'Definition' : 'Term'}</span><span>${status}</span></span>
      <span>${content}</span>
      <span class="prompt">${icon('turn')} ${back ? 'Flip back' : reverse ? 'Recall the term' : 'Recall the definition'}</span></button>
      <div class="row navigation">
      <button class="arrow" data-action="prev" aria-label="Previous card">${icon('prev')}</button>
      <div class="rubric">${back ? button('review',icon('turn')+' Review again','again')+button('known',icon('tick')+' I know it','knew')
          : button('flip','Show answer','primary')}</div>
      <button class="arrow" data-action="next" aria-label="Next card">${icon('next')}</button></div>` + stats +
      `<p class="fine keys">← / → Move &nbsp; · &nbsp; Space Flip &nbsp; · &nbsp; 1 Review again &nbsp; · &nbsp; 2 I know it</p>`;
    if (focus) (document.querySelector(`[data-action="${focus}"]`) || $('flip')).focus({preventScroll:true});
  }

  function syncRetry() {
    // The score belongs to this round. The retry queue is shared by all tabs.
    const left = summary(topic).quick.length;
    const note = $('retry-note'), next = $('check-next');
    if (note.dataset.count === String(left)) return;
    note.dataset.count = left;
    if (!round.length) $('result').textContent = left ? 'Short quiz mistakes' : 'No short quiz mistakes to retry';
    note.textContent = left ? `${left} to retry. Review the explanations in My mistakes or try the questions again.` :
      'Try the chapter quiz for longer questions and worked answers.';
    next.href = left ? studyLink(topic,'check',{retry:1}) : chapter.quiz;
    next.textContent = left ? 'Retry mistakes' : 'Chapter quiz ↗';
  }

  function showCheck() {
    if (current === round.length) {
      activity.innerHTML = `<section class="panel"><p class="eyebrow">5-question check · Topic ${topic}</p>
        <h2 tabindex="-1" id="result">${round.length ? `${points} / ${round.length} correct` : 'No short quiz mistakes to retry'}</h2>
        <p id="retry-note" role="status"></p>
        <div class="buttons"><a id="check-next" class="button primary"></a>
        ${link(studyLink(topic,'check'),'All five questions','button')} ${link(studyLink(topic,'mistakes'),'My mistakes','button')}</div></section>`;
      syncRetry();
      $('result').focus({preventScroll:true});
      return;
    }
    const [id, q] = round[current];
    const answered = selected !== null, right = selected === q.answer;
    const opts = q.options.map((text, i) => {
      const label = !answered ? '' : i === q.answer ? 'Correct' : selected === i ? 'Your choice' : '';
      return `<button class="option ${label ? i === q.answer ? 'right' : 'wrong' : ''}"
        data-choice="${i}" aria-disabled="${answered}"><b>${'ABC'[i]}</b><span>${esc(text)}</span>${label ? `<small>${label}</small>` : ''}</button>`;
    }).join('');
    activity.innerHTML = `<div class="row"><h2>${retry ? 'Retry short quiz' : '5-question check'}</h2>
      <span class="number">${current + 1} / ${round.length} &nbsp; · &nbsp; ${points} correct</span></div>
      <section class="panel"><p class="eyebrow">Topic ${topic} &nbsp; · &nbsp; Question ${id.split('-')[1]}</p>
      <h3 class="question" id="prompt" tabindex="-1">${esc(q.prompt)}</h3>
      <div role="group" aria-labelledby="prompt">${opts}</div>
      ${answered ? `<div class="reason ${right?'':'try'}" role="status"><b>${right?'Correct.':'Review this point.'}</b> ${esc(q.why)}</div>
      <div class="row"><details class="entry"><summary>Review the term · ${esc(q.term)}</summary>
      <p><span lang="zh">${esc(cards[topic][q.term][0])}</span> · ${esc(cards[topic][q.term][1])}</p></details>
      ${button('continue',current+1 === round.length ? 'See results →' : 'Next question →','primary')}</div>` :
      '<p class="fine">Select one answer for immediate feedback. Skipped questions stay unmarked.</p>'}</section>
      <div class="panel row"><div><b>Full chapter quiz</b><p class="fine">${quizList(topic).length} questions · Includes feedback</p></div>
      ${link(chapter.quiz,'Open quiz ↗','button')}</div>`;
  }
  function choose(i) {
    if (selected !== null || !round[current]) return;
    selected = i;
    const [id, q] = round[current], credit = Number(selected === q.answer);
    points += credit;
    store.record(topic, id, credit, 1);
    refreshNavigation();
    showCheck();
    $('announcement').textContent = (credit ? 'Correct. ' : 'Try again. ') + q.why;
    activity.querySelector('[data-action="continue"]').focus({preventScroll:true});
  }
  function showMistakes() {
    const {state,quick,quiz,total} = summary(topic);
    const marked = [...quickList(topic),...quizList(topic)].filter(([id]) => state.marks[id]).length;
    const review = needReview(state);
    const retryQuiz = chapter.quiz.split('#')[0] + '?retry=1';
    const group = (list, isQuick) => {
      if (!list.length) return '';
      const href = isQuick ? studyLink(topic,'check',{retry:1}) : retryQuiz;
      const items = list.map(([id,q]) => {
        const mark = state.marks[id];
        const target = isQuick ? studyLink(topic,'check',{retry:1,question:id}) : `${href}#${id}`;
        const learn = isQuick ? link(studyLink(topic,'cards',{term:q.term}),`Flashcard · ${esc(q.term)}`,'button') :
          link(q.lesson,esc(q.labelLink)+' ↗','button');
        return `<article class="entry"><div class="rail"><b>${isQuick ? 'Q'+id.slice(-1) : esc(q.label)}</b>
        <span>Last mark &nbsp; ${mark.score} / ${mark.max}</span></div>
        <h3>${esc(q.prompt)}</h3><details><summary>Review hint</summary><p>${esc(isQuick?q.why:q.hint)}</p></details>
        <div class="buttons">${link(target,'Retry from here →','button')} ${learn}</div></article>`;
      }).join('');
      return `<section class="panel"><div class="row"><h2>${isQuick?'5-question check':'Chapter quiz'} · ${list.length}</h2>
        ${link(href,'Retry mistakes →','button primary')}</div>${items}</section>`;
    };
    const other = Object.keys(index).filter(n => n !== topic && summary(n).total);
    activity.innerHTML = `<div class="row"><h2>My mistakes</h2>
      <span class="number">${marked} marked · ${total} to retry</span></div>
      <p class="fine">Only marked questions below full credit appear here. Get full marks to remove a question.</p>` +
      group(quick,true) + group(quiz,false) +
      (total ? '' : `<div class="panel"><h2>${marked ? 'All marked questions correct' : 'No saved mistakes yet'}</h2>
        <p>${marked ? 'Check another topic or revisit the questions in this chapter.' :
          'Start with five short questions. After each answer you can see the reasoning and review the key term.'}</p>
        <div class="buttons">${link(studyLink(topic,'check'),'Start 5 questions →','button primary')}
        ${link(chapter.quiz,'Chapter quiz ↗','button')}</div></div>`) +
      (review.length ? `<section class="panel"><div class="row"><h2>Cards to review · ${review.length}</h2>
        ${link(studyLink(topic,'cards',{filter:'review'}),'Practise these cards','button')}</div>
        <div class="tags">${review.map(t => link(studyLink(topic,'cards',{term:t,filter:'review'}),esc(t))).join('')}</div></section>` : '') +
      (other.length ? `<section class="panel"><h2>Mistakes in other topics</h2><div class="tags">
        ${other.map(n => link(studyLink(n,'mistakes'),`Topic ${n} · ${summary(n).total}`)).join('')}</div></section>` : '');
  }

  function act(action) {
    if (action === 'clear' || action === 'clear-all') {
      const all = action === 'clear-all';
      if (!confirm(`Clear card ratings and saved marks for ${all?'all topics':'Topic '+topic} in this browser? This cannot be undone.`)) return;
      for (const n of all ? Object.keys(index) : [topic]) store.clear(n);
      if (mode === 'check' && $('result')) {
        refreshNavigation();
        syncRetry();
      } else openView(true);
      $('announcement').textContent = 'Progress cleared.';
      return;
    }
    if (mode === 'check' && action === 'continue' && selected !== null) {
      current++;
      selected = null;
      showCheck();
      $('prompt')?.focus({preventScroll:true});
      if (activity.getBoundingClientRect().top < 0) activity.scrollIntoView({block:'start'});
      return;
    }
    if (mode !== 'cards') return;
    if (action === 'reverse') {
      reverse = !reverse;
      const page = new URL(location.href);
      if (reverse) page.searchParams.set('reverse','1');
      else page.searchParams.delete('reverse');
      history.replaceState(null, '', page);
      back = false;
      showCards(action);
    } else if (action === 'shuffle') {
      const shown = deck[position];
      shuffle(deck);
      if (deck.length > 1 && shown === deck[0]) deck.push(deck.shift());
      position = 0;
      back = false;
      showCards(action);
      $('announcement').textContent = 'Deck shuffled';
    } else if (deck.length) {
      if (action === 'prev' || action === 'next') move(action === 'next' ? 1 : -1);
      if (action === 'flip') { back = !back; showCards('flip'); }
      if (back && ['review','known'].includes(action)) rate(action);
    }
  }
  function bind() {
    $('room').addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (a && a.pathname === location.pathname && a.origin === location.origin &&
          !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) {
        e.preventDefault();
        navigate(a.href);
        return;
      }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-choice')) choose(Number(b.dataset.choice));
      else act(b.dataset.action);
    });
    $('switch').addEventListener('change', event => navigate(studyLink(event.target.value, mode)));
    activity.addEventListener('change', event => {
      if (event.target.id !== 'filter') return;
      filter = event.target.value;
      history.replaceState(null,'',studyLink(topic,'cards',reverse ? {filter,reverse:1} : {filter}));
      startDeck();
      $('filter').focus({preventScroll:true});
    });
    document.addEventListener('keydown', e => {
      if (mode !== 'cards' || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.repeat ||
          e.target.closest('select,input,textarea,summary,#manage,.site-dialog,.site-head')) return;
      const key = {'ArrowRight':'next','ArrowLeft':'prev','1':'review','2':'known',' ':'flip'}[e.key];
      if (!key || (e.key === ' ' && e.target.closest('button,a'))) return;
      e.preventDefault();
      act(key);
    });
    addEventListener('popstate', () => openView(true));
    const sync = changedTopic => {
      refreshNavigation();
      if (mode === 'mistakes') showMistakes();
      if (mode === 'check' && $('result') && (!changedTopic || changedTopic === topic)) syncRetry();
      if (mode === 'cards' && (!changedTopic || changedTopic === topic)) {
        // Reconcile a filtered deck without discarding the current shuffle or face.
        const currentTerm = deck[position];
        const state = store.read(topic).cards;
        const eligible = terms.filter(t => filter === 'all' || (state[t] || 'new') === filter);
        deck = [...deck.filter(t => eligible.includes(t)), ...eligible.filter(t => !deck.includes(t))];
        const next = deck.indexOf(currentTerm);
        position = next < 0 ? Math.min(position, Math.max(0, deck.length - 1)) : next;
        back = back && next >= 0;
        showCards(activity.contains(document.activeElement) ? document.activeElement.dataset.action : null);
      }
    };
    addEventListener('pageshow', e => { if (e.persisted) sync(); });
    addEventListener('storage', e => {
      if (!e.key) return sync();
      const changed = /^igcs0478:study:v1:([1-9]|10)$/.exec(e.key);
      if (changed) sync(changed[1]);
    });
  }

  async function load(name) {
    if (name === 'cards' && window.CourseLookup) {
      const data = await window.CourseLookup.loadCards();
      if (!data) throw new Error('Study cards unavailable');
      return data;
    }
    const response = await fetch(`resources/study-${name}.json`, {cache:'no-store'});
    if (!response.ok) throw new Error('Study data unavailable');
    return response.json();
  }
  document.addEventListener('DOMContentLoaded', () => Promise.all(['index','cards','checks'].map(load)).then(data => {
    [index, cards, checks] = data;
    bind();
    openView();
    $('loading').hidden = true;
    $('room').hidden = false;
  }).catch(error => {
    console.error(error);
    $('loading').textContent = 'Study materials could not be loaded. ';
    const reload = document.createElement('a');
    reload.href = location.href;
    reload.textContent = 'Reload to check classroom access';
    $('loading').append(reload);
  }));
})();
