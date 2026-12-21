/* The HTML contains every link, including when opened offline without JavaScript. */
(() => {
  'use strict';
  const collections = [...document.querySelectorAll('.collection')];
  const links = [...document.querySelectorAll('.tabs a')];

  function showCollection() {
    const current = collections.find(panel => '#' + panel.id === location.hash);
    if (!current && location.hash === '#main' && links.some(a => a.hasAttribute('aria-current'))) return;
    const active = current || collections[0];
    for (const panel of collections) panel.hidden = panel !== active;
    for (const link of links) {
      if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  for (const panel of collections) {
    const table = panel.querySelector('table');
    const rows = [...table.tBodies[0].rows];
    if (rows.length < 3) continue;
    const form = document.createElement('form');
    form.className = 'filters';
    form.setAttribute('aria-label', 'Filter this collection');
    const fields = [];
    for (const [key, label] of [['year', 'years'], ['season', 'sessions'], ['code', 'components']]) {
      const values = [...new Set(rows.map(row => row.dataset[key]))];
      if (values.length < 2) continue;
      const select = document.createElement('select');
      select.name = key;
      select.setAttribute('aria-label', 'Filter by ' + label.slice(0, -1));
      select.add(new Option('All ' + label, ''));
      for (const value of values) {
        select.add(new Option((key === 'code' ? '0478/' : '') + value, value));
      }
      if (location.hash === '#' + panel.id) {
        const preset = new URLSearchParams(location.search).get(key);
        if (values.includes(preset)) select.value = preset;
      }
      fields.push(select);
      form.append(select);
    }
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'Reset';
    reset.dataset.icon = 'reset';
    const count = document.createElement('output');
    count.setAttribute('aria-live', 'polite');
    form.append(reset, count);
    table.before(form);
    function filterRows() {
      let total = 0;
      for (const row of rows) {
        row.hidden = fields.some(field => field.value && row.dataset[field.name] !== field.value);
        if (!row.hidden) total++;
      }
      table.hidden = total === 0;
      count.textContent = total ? total + ' of ' + rows.length + (panel.id === 'scenario' ? ' scenarios' : ' pairs')
        : 'No matches. Change a filter or reset.';
    }
    reset.addEventListener('click', () => {
      for (const field of fields) field.value = '';
      filterRows();
    });
    form.addEventListener('change', filterRows);
    form.addEventListener('submit', event => event.preventDefault());
    window.addEventListener('pageshow', filterRows);
    filterRows();
  }

  showCollection();
  window.addEventListener('hashchange', showCollection);
})();
