// A small read-only SELECT interpreter for the six visible TRIP rows.
// The parser only builds comparison functions. Pupil input never becomes executable code.
(() => {
  const table = document.querySelector('#trip-data table');
  const columns = [...table.tHead.rows[0].cells].map(cell => cell.textContent);
  const records = [...table.tBodies[0].rows].map(row =>
    [...row.cells].map((cell, i) => i < 2 ? cell.textContent : Number(cell.textContent)));
  const editor = document.querySelector('#sql-text');
  const info = document.querySelector('#sql-info');
  const result = document.querySelector('#sql-result');
  const syntax = document.createElement('details');
  syntax.className = 'sql-syntax';
  syntax.innerHTML = '<summary>TRIP · SELECT guide <span lang="zh">语法与示例</span></summary>' +
    '<dl><dt>SELECT</dt><dd>Choose fields or * from TRIP. For summaries use COUNT(*) or SUM(Fare).</dd>' +
    '<dt>WHERE</dt><dd>Compare with =, &lt;&gt;, &lt;, &lt;=, &gt; or &gt;=. Use single quotes for text, as in Stop = &#39;Park&#39;.</dd>' +
    '<dt>AND / OR</dt><dd>Separate numbers and keywords with a space. AND runs before OR. Use brackets to group conditions.</dd>' +
    '<dt>ORDER BY</dt><dd>Sort on one field. ASCENDING and DESCENDING are the exam forms. ASC and DESC also work.</dd></dl>' +
    '<pre>SELECT Stop, Fare FROM TRIP\nWHERE Open = 1 AND Fare &gt; 5\nORDER BY Fare DESCENDING;</pre>';
  editor.form.before(syntax);
  editor.setAttribute('aria-describedby', 'sql-info');
  const examples = [...document.querySelectorAll('#prediction form[data-predict] pre')].map(pre => pre.textContent);
  if (!examples.length) examples.push(
    editor.value,
    'SELECT COUNT(*) FROM TRIP\nWHERE Open = 1;',
    'SELECT SUM(Fare) FROM TRIP\nWHERE Open = 1;'
  );
  examples.push('SELECT Stop, Fare FROM TRIP\nWHERE Open = 1\nORDER BY Fare DESCENDING;');

  function select(text) {
    const tokens = [];
    const input = text.trim();
    if (!input) throw Error('Enter a query, for example SELECT * FROM TRIP.');
    const token = /\s*('[^']*'|[a-zA-Z_]\w*|-?\d+(?:\.\d+)?|<>|<=|>=|[<>=*(),;])/y;
    while (token.lastIndex < input.length) {
      const match = token.exec(input);
      if (!match) throw Error('Check the punctuation. Use single quotes for text.');
      // A sticky lexer would otherwise accept "1AND" as two adjacent tokens.
      if (/^-?\d/.test(match[1]) && /[a-z_]/i.test(input.charAt(token.lastIndex))) {
        const word = input.slice(token.lastIndex).match(/^[a-z_]+/i)[0];
        throw Error('Add a space after '+match[1]+'. Write '+match[1]+' '+word+' instead of '+match[1]+word+'. 数字与关键字之间要留空格。');
      }
      tokens.push(match[1]);
    }
    let i = 0;
    const peek = () => (tokens[i] || '').toUpperCase();
    function take(word) {
      if (peek() !== word) return false;
      i++;
      return true;
    }
    function need(word) {
      if (!take(word)) throw Error('Expected ' + word + ' near ' + (tokens[i] || 'the end') + '.');
    }
    function column() {
      const index = columns.findIndex(name => name.toUpperCase() === peek());
      if (index < 0) throw Error('Choose a field from TripID, Stop, Fare or Open.');
      i++;
      return index;
    }
    function condition() {
      if (take('(')) {
        const inner = disjunction();
        need(')');
        return inner;
      }
      const col = column(), op = tokens[i++], value = tokens[i++];
      if (!['=', '<>', '<', '<=', '>', '>='].includes(op)) throw Error('Use a comparison such as Fare >= 8.');
      if (!value) throw Error('Supply the value to compare.');
      let target;
      if (col < 2) {
        if (!value.startsWith("'")) throw Error("Put text in single quotes, for example Stop = 'Park'.");
        target = value.slice(1, -1);
      } else {
        target = /^(true|false)$/i.test(value) ? Number(value.toLowerCase() === 'true') : Number(value);
        if (!Number.isFinite(target)) throw Error('Use a number for Fare or Open.');
      }
      return row => {
        const v = row[col];
        switch (op) {
          case '=': return v === target;
          case '<>': return v !== target;
          case '<': return v < target;
          case '>': return v > target;
          case '<=': return v <= target;
          case '>=': return v >= target;
        }
      };
    }
    function conjunction() {
      const tests = [condition()];
      while (take('AND')) tests.push(condition());
      return row => tests.every(test => test(row));
    }
    function disjunction() {
      const groups = [conjunction()];
      while (take('OR')) groups.push(conjunction());
      return row => groups.some(test => test(row));
    }

    if (!take('SELECT')) throw Error('Use one SELECT query on TRIP. Try SELECT Stop, Fare FROM TRIP.');
    const headings = [], fields = [], aggregates = [];
    if (take('*')) {
      headings.push(...columns);
      fields.push(...columns.keys());
    } else {
      do {
        if (peek() === 'COUNT' || peek() === 'SUM') {
          const fn = peek();
          i++;
          need('(');
          const field = fn === 'COUNT' && take('*') ? -1 : column();
          if (fn === 'SUM' && field < 2) throw Error('SUM needs a numeric field.');
          need(')');
          headings.push(fn + '(' + (columns[field] || '*') + ')');
          aggregates.push(rows => fn === 'COUNT' ? rows.length :
            rows.length ? rows.reduce((total, row) => total + row[field], 0) : 'NULL');
        } else {
          const index = column();
          headings.push(columns[index]);
          fields.push(index);
        }
      } while (take(','));
    }
    if (fields.length && aggregates.length) throw Error('Select either fields or summary functions in this exercise.');
    need('FROM');
    if (!take('TRIP')) throw Error('Only the six rows in TRIP are available here. Use FROM TRIP.');
    const data = take('WHERE') ? records.filter(disjunction()) : records.slice();
    if (take('ORDER')) {
      need('BY');
      const key = column();
      const desc = take('DESCENDING') || take('DESC');
      if (!desc && !take('ASCENDING')) take('ASC');
      data.sort((a, b) => (desc ? -1 : 1) * (a[key] < b[key] ? -1 : Number(a[key] > b[key])));
    }
    take(';');
    if (i < tokens.length) throw Error('Unexpected ' + tokens[i] + '. Run one SELECT at a time.');
    const output = aggregates.length ? [aggregates.map(fn => fn(data))] : data.map(row => fields.map(f => row[f]));
    return { headings, output, matches: data.length };
  }

  function clear() {
    result.replaceChildren();
    info.textContent = '';
    info.className = 'feedback';
    editor.removeAttribute('aria-invalid');
  }
  editor.addEventListener('input', clear);
  document.querySelectorAll('#query-lab [data-load]').forEach(button => {
    button.addEventListener('click', () => {
      editor.value = examples[Number(button.dataset.load)];
      clear();
      editor.focus();
    });
  });
  document.querySelector('#run-sql').addEventListener('submit', event => {
    event.preventDefault();
    clear();
    try {
      const { headings, output, matches } = select(editor.value);
      info.className = 'feedback good';
      info.textContent = 'Matching records · ' + matches + ' of ' + records.length;
      const answer = document.createElement('table');
      const row = answer.createTHead().insertRow();
      for (const heading of headings) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = heading;
        row.append(th);
      }
      const body = answer.createTBody();
      for (const values of output) {
        const line = body.insertRow();
        values.forEach(value => { line.insertCell().textContent = value; });
      }
      result.append(answer);
    } catch (err) {
      editor.setAttribute('aria-invalid','true');
      info.className = 'feedback bad';
      info.textContent = err.message;
    }
  });
})();
