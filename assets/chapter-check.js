// Topic 7–10 share one marking flow. Only explicit checks and recorded scores enter My mistakes.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const topic = Number(document.body.dataset.topic);
  const quiz = byId('quiz');
  const written = byId('written-work');
  const review = byId('quiz-review');
  const allQuestions = [...quiz.querySelectorAll('fieldset')];
  const allTasks = [...written.querySelectorAll('.written-question')];
  const allIds = new Set([...allQuestions, ...allTasks].map(item => item.id));
  const mistakes = () => StudyProgress.mistakes(topic).filter(id => allIds.has(id));
  const jump = item => quiz.querySelector('.question-jumps a[href="#' + item.id + '"]');
  const max = task => task.querySelectorAll('input').length;
  const points = task => task.querySelectorAll('input:checked').length;
  const marks = n => n === 1 ? '1 mark' : n + ' marks';
  const draft = q => q.querySelector('.draft-conflict');
  let questions = allQuestions, tasks = allTasks, retry = false;
  const attempt = StudyProgress.attempt(topic, syncMarks);

  // Freeze the set of questions for this attempt, including their original numbers.
  function startRetry() {
    retry = true;
    document.body.classList.add('retrying');
    const missed = new Set(mistakes());
    const include = item => {
      item.hidden = !missed.has(item.id);
      return !item.hidden;
    };
    questions = allQuestions.filter(include);
    tasks = allTasks.filter(include);
    for (const section of byId('main').children) {
      section.hidden = !section.matches('#retry-intro, .chapter-check');
    }
    quiz.closest('section').hidden = !questions.length;
    byId('challenge').hidden = !tasks.length;
    for (const q of allQuestions) jump(q).hidden = q.hidden;
    for (const h of quiz.querySelectorAll('h3')) h.hidden = true;
    quiz.querySelector('.quick-help').textContent = 'Check your answers to see each explanation.';
    byId('check-title').textContent = 'Quick check · ' + marks(questions.length);
    byId('writing-title').textContent = 'Written practice · ' + marks(tasks.reduce((sum, t) => sum + max(t), 0));
    quiz.querySelectorAll('a[href="#challenge"]').forEach(a => { a.hidden = !tasks.length; });
    written.querySelector('a[href="#quiz"]').hidden = !questions.length;
    byId('retry-title').textContent = missed.size ? 'Retry mistakes' : 'No mistakes to retry';
    document.title = 'Retry mistakes | Topic ' + topic + ' | IGCS0478';
  }

  function updateStudyLinks() {
    const ids = mistakes();
    const saved = StudyProgress.durable();
    const note = saved
      ? 'Marks stay in this browser. Clear them in My mistakes.'
      : 'Browser storage is blocked. Marks last only until you leave this page.';
    document.querySelectorAll('.storage-note').forEach(el => { el.textContent = note; });
    document.querySelectorAll('.retry-link').forEach(link => {
      link.hidden = !ids.length;
      link.textContent = (retry ? 'Restart with remaining mistakes (' : 'Retry mistakes (') + ids.length + ')';
    });
    if (!retry) return;
    const items = [...questions, ...tasks];
    const total = items.length;
    const latest = StudyProgress.read(topic).marks;
    const cleared = items.some(item => !latest[item.id]);
    const pending = questions.some(draft);
    const outstanding = items.filter(item => ids.includes(item.id)).length;
    const message = !total ? saved
      ? 'Start the full practice to build a review list. Skipped questions stay off the list.'
      : 'Browser storage is blocked. You can still mark and retry questions on the full practice page.'
      : pending ? 'Review the highlighted drafts before finishing this retry.'
      : cleared ? 'Saved marks were cleared. Check your answers or record your scores to start again.'
      : outstanding ? outstanding + ' of ' + total + ' still to correct. Full marks remove a question from My mistakes.'
      : 'All caught up. You cleared this set of mistakes.';
    byId('retry-summary').textContent = message;
    document.querySelectorAll('.retry-done').forEach(el => { el.hidden = !total || pending || cleared || !!outstanding; });
  }

  function updateQuestions({reset = false, report = false} = {}) {
    let count = 0, correct = 0, pending = 0;
    review.replaceChildren();
    for (const q of questions) {
      const choice = !reset && q.querySelector('input:checked');
      if (choice) count++;
      const graded = !q.querySelector('.feedback').hidden;
      const state = !choice ? 'unanswered' : draft(q) ? 'draft' : !graded ? 'answered'
        : choice.value === q.dataset.answer ? 'correct' : 'retry';
      if (state === 'correct') correct++;
      if (state === 'draft') pending++;
      const link = jump(q);
      const number = q.id.slice('quiz-q'.length);
      link.dataset.status = state;
      link.setAttribute('aria-label', 'Question ' + number + ', ' + state);
      link.textContent = number + ({correct:' ✓', retry:' ×', answered:' •', draft:' !', unanswered:''})[state];
      if (state === 'draft' || (graded && state !== 'correct')) {
        const copy = link.cloneNode(true);
        copy.textContent = 'Q' + number + ' · ' + state;
        review.append(copy);
      }
    }
    byId('answer-count').textContent = count + ' / ' + questions.length + ' answered';
    review.hidden = !review.children.length;
    if (report) {
      const unanswered = questions.length - count;
      if (pending) {
        const marked = count - pending;
        const result = marked ? correct + ' / ' + marked + ' marked answers correct. ' : '';
        const summary = unanswered ? unanswered + ' unanswered. ' : '';
        byId('quiz-score').textContent = result + summary + 'Review ' + pending + (pending === 1 ? ' draft' : ' drafts') + ' before marking.';
      } else {
        const extra = unanswered ? unanswered + ' unanswered.' : correct === questions.length
          ? 'Full marks on the quick check.' : 'Use the links to review each explanation.';
        byId('quiz-score').textContent = correct + ' / ' + questions.length + ' correct. ' + extra;
      }
    }
  }

  function clearFeedback(q) {
    const feedback = q.querySelector('.feedback');
    feedback.hidden = true;
    feedback.textContent = '';
    q.querySelectorAll('[data-result]').forEach(label => { delete label.dataset.result; });
    byId('quiz-score').textContent = '';
  }

  function markQuestion(q) {
    const feedback = q.querySelector('.feedback');
    // An unchanged grade or a conflicted draft never overwrites a newer mark.
    if (!feedback.hidden || draft(q)) return;
    const choice = q.querySelector('input:checked');
    feedback.hidden = false;
    if (!choice) {
      feedback.className = 'feedback';
      feedback.textContent = 'Choose one answer. This question is still unmarked.';
      return;
    }
    const answer = q.querySelector('input[value="' + q.dataset.answer + '"]');
    const right = choice === answer;
    if (!right) choice.closest('label').dataset.result = 'incorrect';
    answer.closest('label').dataset.result = 'correct';
    const key = answer.closest('label').textContent.trim();
    feedback.className = 'feedback ' + (right ? 'good' : 'bad');
    feedback.textContent = (right ? 'Correct. ' : 'The answer is “' + key + '”. ') + feedback.dataset.explanation;
    attempt.record(q.id, Number(right), 1);
  }

  function protectDraft(q, latest) {
    draft(q)?.remove();
    const row = document.createElement('div');
    row.className = 'draft-conflict';
    const note = document.createElement('span');
    note.setAttribute('role', 'status');
    note.textContent = latest ? 'Draft kept. Another tab saved ' + latest.score + ' / ' + latest.max + '.'
      : 'Draft kept. Another tab cleared this mark.';
    row.append(note);
    for (const use of [true, false]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = use ? (latest ? 'Replace with draft' : 'Mark draft') : 'Discard draft';
      button.addEventListener('click', () => {
        attempt.sync();
        // A delayed update replaces this row. Require a decision on the new mark.
        if (!row.isConnected) return;
        row.remove();
        if (use) markQuestion(q);
        else q.querySelector('input:checked').checked = false;
        updateQuestions({report: !!byId('quiz-score').textContent});
        updateStudyLinks();
        q.focus({preventScroll: true});
      });
      row.append(button);
    }
    q.querySelector('.feedback').before(row);
  }

  quiz.addEventListener('submit', event => {
    event.preventDefault();
    attempt.sync();
    questions.forEach(markQuestion);
    updateQuestions({report: true});
    updateStudyLinks();
  });
  quiz.addEventListener('change', event => {
    clearFeedback(event.target.closest('fieldset'));
    updateQuestions();
  });
  quiz.addEventListener('reset', () => {
    quiz.querySelectorAll('.draft-conflict').forEach(row => row.remove());
    questions.forEach(clearFeedback);
    // The browser clears the radio buttons after dispatching reset.
    updateQuestions({reset: true});
    updateStudyLinks();
  });

  function updateWritten(reset = false) {
    let total = 0, possible = 0, recorded = 0;
    for (const task of tasks) {
      const score = reset ? 0 : points(task), outOf = max(task);
      const saved = task.hasAttribute('data-recorded');
      if (saved) recorded++;
      total += score;
      possible += outOf;
      const label = score + ' / ' + outOf;
      const button = task.querySelector('.record-score');
      button.textContent = (saved ? 'Recorded ' : 'Record ') + label;
      button.disabled = saved;
      task.querySelector('.task-result').textContent = saved ? 'Recorded · ' + label
        : score ? 'Draft · ' + label : 'Unmarked';
    }
    byId('written-score').textContent = 'Self-assessed · ' + total + ' / ' + possible +
      ' · ' + recorded + ' of ' + tasks.length + ' recorded';
  }

  function clearRecord(task) {
    task.removeAttribute('data-recorded');
    task.querySelector('.record-note').textContent = '';
  }
  written.addEventListener('input', event => {
    const task = event.target.closest('.written-question');
    if (event.target.matches('textarea')) {
      task.querySelectorAll('input:checked').forEach(box => { box.checked = false; });
    }
    clearRecord(task);
    updateWritten();
  });
  written.addEventListener('click', event => {
    if (!event.target.closest('.record-score')) return;
    const task = event.target.closest('.written-question');
    const score = points(task), total = max(task);
    attempt.record(task.id, score, total);
    task.dataset.recorded = score === total ? 'full' : 'partial';
    const feedback = task.querySelector('.record-note');
    feedback.className = 'record-note ' + (score === total ? 'good' : 'bad');
    feedback.textContent = score === total ? 'Full marks. All points covered.'
      : 'Review the unchecked points, then try this task again.';
    updateWritten();
    updateStudyLinks();
  });
  written.addEventListener('reset', () => {
    tasks.forEach(clearRecord);
    written.querySelectorAll('details').forEach(item => { item.open = false; });
    updateWritten(true);
  });

  function syncMarks(changed, latest) {
    for (const q of questions) {
      if (!changed.has(q.id)) continue;
      // Changes hide feedback. Keep unsubmitted choices, but retire old grades.
      const choice = q.querySelector('input:checked');
      if (choice && q.querySelector('.feedback').hidden) protectDraft(q, latest[q.id]);
      else if (choice) choice.checked = false;
      clearFeedback(q);
    }
    for (const task of tasks) {
      if (!changed.has(task.id)) continue;
      // Preserve the student's text and checklist as a draft, with Record available again.
      clearRecord(task);
    }
    updateQuestions();
    updateWritten();
    updateStudyLinks();
    const cleared = [...changed].some(id => !latest[id]);
    const message = cleared ? 'Saved marks cleared in another tab.' : 'Marks updated in another tab.';
    document.querySelectorAll('.storage-note').forEach(el => { el.textContent = message; });
  }

  // With blocked storage a page reload would lose the set. Start the retry in place.
  document.querySelectorAll('.retry-link').forEach(link => link.addEventListener('click', event => {
    if (StudyProgress.durable()) return;
    event.preventDefault();
    // Make the Full practice link a real page navigation, even after an in-place retry.
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      history.replaceState(null, '', link.href);
    }
    quiz.reset();
    written.reset();
    startRetry();
    updateQuestions();
    updateWritten();
    updateStudyLinks();
    byId('retry-title').focus();
  }));
  if (new URLSearchParams(location.search).get('retry') === '1') startRetry();
  updateQuestions();
  updateWritten();
  updateStudyLinks();
})();

// Printing is independent of marking. The browser's own print shortcut always
// produces a blank sheet. A personal copy includes only the learner's inputs.
(() => {
  'use strict';
  const tasks = document.querySelectorAll('#written-work .written-question');
  const body = document.body;
  function clearCopy() {
    body.classList.remove('print-responses');
    for (const response of document.querySelectorAll('.print-response')) response.remove();
  }
  window.addEventListener('afterprint', clearCopy);
  function printPaper(personal) {
    clearCopy();
    if (personal) {
      for (const task of tasks) {
        const response = document.createElement('div');
        response.className = 'print-response';
        response.textContent = task.querySelector('textarea').value || 'No response';
        task.append(response);
      }
      body.classList.add('print-responses');
    }
    window.print();
  }
  for (const title of document.querySelectorAll('#check-title, #writing-title')) {
    const bar = document.createElement('div');
    bar.className = 'paper-heading';
    title.before(bar);
    const tools = document.createElement('div');
    tools.className = 'paper-tools';
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-label', 'Print chapter practice');
    for (const personal of [false, true]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = personal ? 'Print my answers' : 'Print blank';
      button.addEventListener('click', () => printPaper(personal));
      tools.append(button);
    }
    bar.append(title, tools);
  }
  for (const task of tasks) {
    const marks = document.createElement('span');
    marks.className = 'paper-marks';
    marks.textContent = task.querySelectorAll('input[type="checkbox"]').length + ' marks';
    task.querySelector('h3').append(marks);
  }
})();
