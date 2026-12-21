/* Keep responses in the page. Pass only explicit marks to the browser's progress store. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const topic = Number(document.body.dataset.topic);
  const bank = JSON.parse(byId('quiz-data').textContent).map((q, i) => ({...q, number: i + 1}));
  const hub = byId('hub').getAttribute('href');
  const meta = document.querySelector('.meta');
  const fullMeta = meta.textContent;
  const intro = document.querySelector('.intro');
  const fullIntro = intro.innerHTML;
  let retry, questions, marks, written, total, auto;
  const esc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const card = i => byId('q' + questions[i].number);
  const markLabel = n => n === 1 ? '1 mark' : n + ' marks';
  const isMulti = q => Array.isArray(q.answer);
  const instant = q => topic === 4 && q.options && !isMulti(q);
  const attempt = StudyProgress.attempt(topic, syncMarks);

  function missedQuestions() {
    const missed = new Set(StudyProgress.mistakes(topic));
    return bank.filter(q => missed.has('q' + q.number));
  }

  function updateReview() {
    const left = missedQuestions().length;
    document.querySelectorAll('.retry').forEach(link => {
      link.hidden = !left;
      link.textContent = 'Retry mistakes · ' + left;
    });
    byId('storage-note').textContent = StudyProgress.durable()
      ? 'Marks stay in this browser. Full credit removes a question from My mistakes.'
      : 'Storage unavailable. Retry mistakes here before leaving this page.';
  }

  function startAttempt() {
    retry = new URLSearchParams(location.search).get('retry') === '1';
    // Snapshot the set so a correct answer never removes a card mid-attempt.
    questions = retry ? missedQuestions() : bank;
    marks = questions.map(() => null);
    written = questions.reduce((sum, q) => sum + (q.points ? q.marks : 0), 0);
    total = questions.reduce((sum, q) => sum + q.marks, 0);
    auto = total - written;
    const count = questions.length;
    document.querySelector('main').classList.toggle('empty', !count);
    byId('print').hidden = !count;
    byId('results').hidden = true;
    document.querySelectorAll('.full-quiz').forEach(link => { link.hidden = !retry; });
    if (!count) {
      meta.textContent = 'Retry mistakes';
      byId('questions').innerHTML = `<h2>No questions to retry</h2>
        <p>${StudyProgress.durable() ? 'There are no mistakes saved for this topic in this browser.'
          : 'Storage is unavailable. Retry mistakes on the quiz page before you leave it.'}</p>
        <a class="full-quiz" href="${esc(document.querySelector('aside .full-quiz').getAttribute('href'))}">Open full quiz →</a>`;
      return;
    }
    document.querySelector('progress').max = count;
    meta.textContent = retry
      ? `Retry mistakes · ${count} ${count === 1 ? 'question' : 'questions'} · ${markLabel(total)}`
      : fullMeta;
    // Retain the scenario and units where needed. Full-paper instructions can refer to absent questions.
    intro.innerHTML = retry && [3, 4].includes(topic) ? '' : fullIntro;
    if (retry) {
      intro.insertAdjacentHTML('afterbegin', `<p><strong>Retry mistakes · 错题重练</strong>
        Original question numbers are shown. ${written ? 'Write your answers before opening each marking guide.' : ''}</p>`);
    }
    render();
  }

  function setMark(i, score) {
    const q = questions[i];
    marks[i] = score;
    if (score !== null) attempt.record('q' + q.number, score, q.marks);
  }

  function responseArea(q, n) {
    if (q.points) {
      const limit = q.points.length > q.marks ? ` Choose up to ${q.marks}.` : '';
      return `<textarea rows="${Math.min(q.marks + 1, 6)}" aria-label="Your answer to question ${n}"
        placeholder="Write your answer here or on paper."></textarea>
        <div class="print-only">${'<div class="line"></div>'.repeat(q.marks + 1)}</div>
        <button type="button" class="reveal-btn" aria-expanded="false" aria-controls="a${n}">Show marking guide</button>
        <div class="structured-answer" id="a${n}" hidden>
          <p>Tick each point your answer covers. One mark per point.${limit}</p>
          ${q.points.map(point => `<label class="point"><input type="checkbox" class="credit">${esc(point)}</label>`).join('')}
          <label class="point no-credit"><input type="checkbox" class="zero">I scored zero for this answer.</label>
          <p class="subtotal" role="status"></p>
        </div>`;
    }
    if (q.pairs) {
      return `<p class="print-only">${q.choices.map(esc).join(' · ')}</p>
        ${q.pairs.map(([scenario], pos) => `<div class="pair">
          <label for="match-${n}-${pos}">${pos + 1}. ${esc(scenario)}</label>
          <select id="match-${n}-${pos}">
            <option value="">Select a threat</option>
            ${q.choices.map((text, k) => `<option value="${k}">${esc(text)}</option>`).join('')}
          </select><div class="line print-only"></div>
          <div class="explanation" hidden></div>
        </div>`).join('')}`;
    }
    if (q.options) {
      const multi = isMulti(q);
      return `${multi ? `<p class="limit">Choose exactly ${q.answer.length}. Each correct choice earns one mark.</p>` : ''}
        <div class="options-grid" id="q${n}-options">
          ${q.options.map((option, k) => `<label class="option-btn">
            <input type="${multi ? 'checkbox' : 'radio'}" name="choice-${n}" value="${k}">
            <span>${String.fromCharCode(65 + k)}.</span><span>${esc(option)}</span>
          </label>`).join('')}
        </div>`;
    }
    return `<label class="entry"><input type="text" inputmode="${q.unit === 'hex' ? 'text' : 'numeric'}"
      autocomplete="off" spellcheck="false" aria-label="Answer in ${esc(q.unit)}">
      <span class="line print-only"></span><span>${esc(q.unit)}</span></label>`;
  }

  function questionHTML(q, i) {
    const n = q.number;
    const lesson = hub + '#lesson-' + q.lesson.replace('.', '-');
    const heading = retry ? q.section.replace(/ · \d+ marks$/, '') : q.section;
    const section = q.section !== questions[i - 1]?.section
      ? `<h2 class="section-title">${esc(heading)}</h2>` : '';
    const button = q.points || instant(q) ? '' : '<button type="button" class="check-answer-btn">Check answer</button>';
    return `${section}<article class="question-card" id="q${n}" aria-labelledby="prompt-${n}">
      <div class="q-number"><span>Question ${n}</span><span class="worth" data-max="${markLabel(q.marks)}">${markLabel(q.marks)}</span></div>
      <h3 id="prompt-${n}">${esc(q.prompt)}</h3>
      ${responseArea(q, n)}
      <div class="actions">${button}<a href="${esc(lesson)}" target="_blank" rel="noopener">Review lesson ${esc(q.lesson)} ↗</a></div>
      <div class="feedback" role="status" hidden></div>
    </article>`;
  }

  function render() {
    byId('questions').innerHTML = questions.map(questionHTML).join('');
    byId('jump').innerHTML = questions.map(q => `<a href="#q${q.number}">${q.number}</a>`).join('');
    byId('results').hidden = true;
    questions.forEach((q, i) => {
      const box = card(i);
      if (q.points) {
        const guide = box.querySelector('.structured-answer');
        const button = box.querySelector('.reveal-btn');
        button.addEventListener('click', () => {
          guide.hidden = !guide.hidden;
          button.setAttribute('aria-expanded', String(!guide.hidden));
          button.textContent = guide.hidden ? 'Show marking guide' : 'Hide marking guide';
        });
        guide.addEventListener('change', event => markWritten(i, event.target));
        box.querySelector('textarea').addEventListener('input', () => {
          if (marks[i] === null) return;
          guide.querySelectorAll('input').forEach(input => { input.checked = false; });
          markWritten(i);
        });
      } else {
        box.addEventListener('input', () => {
          delete box.dataset.stale;
          if (instant(q)) check(i);
          else if (marks[i] !== null || !box.querySelector('.feedback').hidden) {
            marks[i] = null;
            resetFeedback(box);
            update();
          }
        });
        box.querySelector('.check-answer-btn')?.addEventListener('click', () => check(i));
        box.addEventListener('keydown', event => {
          if (event.target.type === 'text' && event.key === 'Enter') check(i);
        });
      }
    });
    update();
  }

  function markWritten(i, changed) {
    const guide = card(i).querySelector('.structured-answer');
    const zero = guide.querySelector('.zero');
    const points = Array.from(guide.querySelectorAll('.credit'));
    if (changed === zero && zero.checked) points.forEach(p => { p.checked = false; });
    if (changed !== zero) zero.checked = false;
    const count = points.filter(p => p.checked).length;
    points.forEach(p => { p.disabled = !p.checked && count >= questions[i].marks; });
    const q = questions[i];
    setMark(i, zero.checked ? 0 : count || null);
    guide.querySelector('.subtotal').textContent = marks[i] === null
      ? 'Select earned points or record zero.' : `Self-marked · ${count} / ${q.marks}`;
    const feedback = card(i).querySelector('.feedback');
    feedback.hidden = marks[i] === null;
    feedback.classList.toggle('wrong', count < q.marks);
    feedback.textContent = count === q.marks ? 'Full credit. You covered enough points.'
      : `Review lesson ${q.lesson}. ${q.tip}`;
    update();
  }

  function resetFeedback(box) {
    box.querySelector('.feedback').hidden = true;
    box.querySelectorAll('.explanation').forEach(row => { row.hidden = true; });
    box.querySelectorAll('.option-btn').forEach(el => el.classList.remove('correct', 'incorrect'));
  }

  function syncMarks(changed, latest) {
    questions.forEach((q, i) => {
      const id = 'q' + q.number;
      if (!changed.has(id)) return;
      const box = card(i);
      marks[i] = null;
      resetFeedback(box);
      if (q.points) {
        // Keep written work on the page, but the old self-assessment is no longer current.
        box.querySelectorAll('.structured-answer input').forEach(input => {
          input.checked = false;
          input.disabled = false;
        });
        box.querySelector('.subtotal').textContent = '';
      } else if (box.querySelector('input:checked') ||
                 [...box.querySelectorAll('select, input[type="text"]')].some(el => el.value)) {
        // Preserve the response as a draft. Batch checking must never re-save it.
        box.dataset.stale = 'true';
        const feedback = box.querySelector('.feedback');
        feedback.hidden = false;
        feedback.classList.add('wrong');
        feedback.textContent = (latest[id] ? 'Mark updated' : 'Mark cleared') +
          ' in another tab. Edit your answer to mark it again.';
      }
    });
    update();
    byId('storage-note').textContent = [...changed].some(id => !latest[id])
      ? 'Saved marks cleared in another tab.' : 'Marks updated in another tab.';
  }

  function check(i, batch = false) {
    const q = questions[i], box = card(i);
    if (!batch) attempt.sync();
    if (q.points || box.dataset.stale || (batch && marks[i] !== null)) return;
    const feedback = box.querySelector('.feedback');
    resetFeedback(box);
    let score = 0, solution = '', missing = '';
    if (q.options) {
      const selected = Array.from(box.querySelectorAll('input:checked'), el => Number(el.value));
      const answers = isMulti(q) ? q.answer : [q.answer];
      if (selected.length !== answers.length) {
        missing = isMulti(q) ? `Select exactly ${answers.length} options.` : 'Choose an answer first.';
      } else {
        score = selected.filter(value => answers.includes(value)).length * q.marks / answers.length;
        solution = answers.map(k => String.fromCharCode(65 + k) + '. ' + q.options[k]).join(' · ');
        box.querySelectorAll('.option-btn').forEach((label, k) => {
          if (answers.includes(k)) label.classList.add('correct');
          else if (selected.includes(k)) label.classList.add('incorrect');
        });
      }
    } else if (q.pairs) {
      const selections = Array.from(box.querySelectorAll('select'), el => el.value);
      if (selections.some(val => val === '')) missing = 'Choose a threat for each incident.';
      else if (new Set(selections).size !== selections.length) missing = 'Use each threat once. Change the repeated choices before marking.';
      else {
        box.querySelectorAll('.explanation').forEach((el, k) => {
          const [, answer, reason] = q.pairs[k];
          const correct = Number(selections[k]) === answer;
          if (correct) score++;
          el.classList.toggle('wrong', !correct);
          el.textContent = (correct ? 'Correct. ' : 'Review. ') + q.choices[answer] + ' — ' + reason;
          el.hidden = false;
        });
      }
    } else {
      const value = box.querySelector('input').value.trim().toUpperCase();
      if (!value) missing = 'Enter your answer first.';
      else if (q.unit === '8 bits' && !/^[01]{4} ?[01]{4}$/.test(value)) missing = 'Enter eight bits, together or in two groups of four. Remember to use only 0 and 1.';
      else if (q.unit === 'hex' && !/^[0-9A-F]{2}$/.test(value)) missing = 'Enter two hexadecimal digits together. Remember to use 0–9 or A–F.';
      else if (!['8 bits', 'hex'].includes(q.unit) && !/^\d+$/.test(value)) missing = 'Enter a whole number without spaces. Remember to leave out the unit.';
      else {
        const answer = q.unit === '8 bits' ? value.replace(' ', '')
          : q.unit === 'hex' ? value : value.replace(/^0+(?=\d)/, '');
        score = answer === q.answer ? q.marks : 0;
        solution = q.answer + ' (' + q.unit + ')';
      }
    }
    setMark(i, missing ? null : score);
    feedback.hidden = false;
    feedback.classList.toggle('wrong', score !== q.marks);
    if (missing) feedback.textContent = missing;
    else {
      const title = score === q.marks ? 'Correct' : score ? 'Partly correct' : 'Try again';
      feedback.innerHTML = `<strong>${title} · ${score} / ${q.marks}</strong>
        ${solution ? `<p><b>Answer</b> &nbsp; ${esc(solution)}</p>` : ''}
        ${q.why ? `<p>${esc(q.why)}</p>` : ''}
        ${q.tip ? `<p class="tip"><b>Remember</b> &nbsp; ${esc(q.tip)}</p>` : ''}`;
    }
    if (!batch) update();
  }

  function update() {
    updateReview();
    const done = marks.filter(m => m !== null).length;
    const score = marks.reduce((sum, m) => sum + (m || 0), 0);
    const self = marks.reduce((sum, m, i) => sum + (questions[i].points ? m || 0 : 0), 0);
    byId('status').textContent = `${score} / ${total} marks`;
    byId('progress-text').textContent = `${done} of ${marks.length} marked`;
    document.querySelector('progress').value = done;
    const split = (auto ? `<div><span>Automatic</span><b>${score - self} / ${auto}</b></div>` : '') +
      (written ? `<div><span>Self-marked</span><b>${self} / ${written}</b></div>` : '');
    byId('breakdown').innerHTML = split;
    const pending = [], review = [];
    Array.from(byId('jump').children).forEach((link, i) => {
      const n = questions[i].number;
      const full = marks[i] === questions[i].marks;
      const unmarked = marks[i] === null;
      const label = unmarked ? 'Not marked' : `${marks[i]} / ${questions[i].marks}`;
      const state = unmarked ? 'pending' : full ? 'full' : 'review';
      link.dataset.state = state;
      link.setAttribute('aria-label', `Question ${n}. ${label}`);
      link.title = label;
      card(i).dataset.state = state;
      card(i).querySelector('.worth').textContent = unmarked ? markLabel(questions[i].marks) : `${label} marks`;
      if (!full) (unmarked ? pending : review).push(`<a href="#q${n}">Q${n}</a>`);
    });
    if (byId('results').hidden) return;
    byId('results-title').textContent = `${pending.length ? 'Progress' : 'Your result'} · ${score} / ${total}`;
    byId('report').innerHTML = `<div class="split">${split}</div>
      ${pending.length ? `<p>${pending.length} left to mark. Complete each answer or use its marking guide.</p>
      <div class="links">${pending.join(' ')}</div>` : ''}
      ${review.length ? `<p>Review these questions and try again.</p><div class="links">${review.join(' ')}</div>` : ''}
      ${score === total ? (retry ? '<p>Full marks. Every question in this retry earned full credit.</p>'
        : '<p>Full marks. You have completed every question.</p>') : ''}`;
  }

  document.querySelectorAll('.finish').forEach(button => button.addEventListener('click', () => {
    attempt.sync();
    questions.forEach((_, i) => check(i, true));
    byId('results').hidden = false;
    update();
    byId('results').focus({preventScroll: true});
    byId('results').scrollIntoView({block:'center'});
  }));
  byId('restart').addEventListener('click', () => {
    if (!confirm('Restart this attempt? Your answers will clear. Your saved progress will stay.')) return;
    marks.fill(null);
    render();
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
  });
  byId('print').addEventListener('click', () => window.print());
  // With storage disabled a page load would discard the in-memory retry list.
  document.addEventListener('click', event => {
    const link = event.target.closest('.retry, .full-quiz');
    if (!link || StudyProgress.durable() || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState(null, '', link.href);
    startAttempt();
    window.scrollTo(0, 0);
  });
  startAttempt();
})();
