// Local per-topic state shared by the flashcards and both chapter quiz formats.
// Deliberately keep only card ratings and the last mark for each question.
(() => {
  'use strict';
  const prefix = 'igcs0478:study:v1:';
  const memory = new Map();
  let persistent = false;
  try {
    localStorage.setItem(prefix + 'test', '1');
    localStorage.removeItem(prefix + 'test');
    persistent = true;
  } catch { /* A classroom computer may block storage. Keep this page usable. */ }

  const validTopic = topic => /^(?:[1-9]|10)$/.test(String(topic));
  const validId = (topic, id) => /^quick-[1-5]$/.test(id) || (Number(topic) <= 6 ? /^q[1-9]\d?$/ : /^(quiz-q[1-9]\d?|written-q[12])$/).test(id);
  const validMark = (score, max) => Number.isFinite(score) && Number.isInteger(max) &&
    max > 0 && score >= 0 && score <= max;
  function read(topic) {
    const key = prefix + topic;
    const data = {cards: Object.create(null), marks: Object.create(null)};
    if (!validTopic(topic)) return data;
    let raw = memory.get(key);
    if (persistent) {
      try { raw = localStorage.getItem(key); }
      catch { persistent = false; }
    }
    if (!raw) return data;
    let saved;
    try { saved = JSON.parse(raw); } catch { return data; }
    for (const [term, value] of Object.entries(saved?.cards || {})) {
      if (value === 'known' || value === 'review') data.cards[term] = value;
    }
    for (const [id, value] of Object.entries(saved?.marks || {})) {
      if (validId(topic, id) && validMark(value?.score, value?.max))
        data.marks[id] = {score: value.score, max: value.max};
    }
    return data;
  }

  function write(topic, data) {
    if (!validTopic(topic)) return;
    const key = prefix + topic;
    const value = data ? JSON.stringify(data) : null;
    memory.set(key, value);
    if (persistent) {
      try {
        if (value) localStorage.setItem(key, value);
        else localStorage.removeItem(key);
      } catch { persistent = false; }
    }
  }

  function record(topic, id, score, max) {
    if (!validId(topic, id) || !validMark(score, max)) return;
    const data = read(topic);
    if (data.marks[id]?.score === score && data.marks[id]?.max === max) return;
    data.marks[id] = {score, max};
    write(topic, data);
  }

  // Track the marks this page has seen, never the student's answers. Reconcile before
  // batch marking as well as on storage events, which can be delayed in background tabs.
  function attempt(topic, onChange) {
    let seen = read(topic).marks;
    function sync() {
      const current = read(topic).marks;
      const ids = new Set([...Object.keys(seen), ...Object.keys(current)]);
      const changed = [...ids].filter(id => !id.startsWith('quick-') &&
        (seen[id]?.score !== current[id]?.score || seen[id]?.max !== current[id]?.max));
      seen = current;
      if (changed.length) onChange(new Set(changed), current);
    }
    window.addEventListener('storage', event => {
      if (event.key === null || event.key === prefix + topic) sync();
    });
    window.addEventListener('pageshow', sync);
    return {
      sync,
      record(id, score, max) {
        record(topic, id, score, max);
        seen[id] = {score, max};
      }
    };
  }

  window.StudyProgress = Object.freeze({
    read, record, attempt,
    durable: () => persistent,
    mistakes(topic) {
      return Object.entries(read(topic).marks).filter(([id, m]) => !id.startsWith("quick-") && m.score < m.max).map(([id]) => id);
    },
    rate(topic, term, value) {
      if (!term || !['known','review',null].includes(value)) return;
      const data = read(topic);
      if (value) data.cards[term] = value;
      else delete data.cards[term];
      write(topic, data);
    },
    clear(topic) { write(topic, null); }
  });
})();
