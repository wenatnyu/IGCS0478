(function systems() {
  'use strict';
  const get = id => document.getElementById(id);

  function transmission(root) {
    const faults = [
      ['No fault', '1100'],
      ['One bit flipped', '1000'],
      ['Two bits flipped', '1010'],
      ['Packet lost', null],
      ['ACK lost', '1100']
    ];
    root.innerHTML = `
      <div class="sys-grid">
        <div class="sys-panel">
          <div class="sys-row"><h2>Packet switching</h2><span class="sys-tag" id="net-count"></span></div>
          <p>Split a message into numbered packets. Routers can forward each packet along a different path.</p>
          <div class="sys-routes">
            <div class="sys-route"><small>Packet</small><small>Via routers</small><small>Arrival</small></div>
            <div id="net-routes"></div>
          </div>
          <div class="sys-row"><h3>Reassembly</h3><small>In sequence order</small></div>
          <div class="sys-slots" id="net-message"></div>
          <p id="net-order"></p>
        </div>
        <div class="sys-panel">
          <div class="sys-row"><h2>Even parity &amp; ARQ</h2><button id="net-reset">Reset</button></div>
          <label class="sys-row">Packet 2 fault
            <select id="net-fault">${faults.map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select>
          </label>
          <div id="net-check"></div>
          <div class="sys-note" id="net-status" role="status"></div>
          <button class="sys-primary" id="net-next"></button>
          <p>Automatic repeat request (ARQ) resends a packet after a negative acknowledgement or timeout. An ACK confirms receipt.</p>
        </div>
      </div>`;
    const payloads = ['1011', '1100', '1001'];
    const routers = ['A → C', 'A → B → C', 'B → C'];
    const fault = get('net-fault');
    const next = get('net-next');
    let step = 0;
    function draw() {
      const kind = Number(fault.value);
      const sent = step >= 1;
      const retry = step >= 2;
      const received = retry ? payloads[1] : faults[kind][1];
      const ones = received ? received.split('1').length - 1 : 0;
      const valid = received && ones % 2 === 0;
      const timeout = !retry && (kind === 3 || kind === 4);
      const accepted = sent && valid;
      const delivered = [sent && payloads[0], accepted && received, sent && payloads[2]];
      get('net-count').textContent = `${delivered.filter(Boolean).length} / 3 received`;
      get('net-routes').innerHTML = payloads.map((bits, i) => {
        const status = !sent ? 'Ready' : i === 0 ? '1st' : i === 2 ? '2nd' :
          !received ? 'Lost' : !valid ? 'Rejected' : retry && kind !== 4 ? 'Retry' : '3rd';
        return `<div class="sys-route"><b>P${i+1} <code>${bits}</code></b><code>${routers[i]}</code><strong class="${delivered[i] ? 'sys-ok' : sent ? 'sys-warn' : ''}">${status}</strong></div>`;
      }).join('');
      get('net-message').innerHTML = delivered.map((bits,i) => `<div><small>P${i+1}</small><code class="${bits && bits !== payloads[i] ? 'sys-warn' : ''}">${bits || '····'}</code></div>`).join('');
      get('net-order').textContent = !sent ? 'Can packet 3 arrive before packet 2?' :
        !accepted ? 'P1 and P3 are buffered while the receiver waits for P2.' :
        received !== payloads[1] ? 'The message is complete but corrupted. P2 changed from 1100 to 1010.' :
        'P1 → P3 → P2 arrived out of order. Sequence numbers restore the original message.';
      function row(label, bits) {
        const digits = (bits || '····') + (bits ? '0' : '·');
        return `<div class="sys-bits"><span>${label}</span>${[...digits].map((bit,i) =>
          `<code class="${bits && bit !== '11000'[i] ? 'sys-diff' : ''}">${bit}</code>`).join('')}</div>`;
      }
      get('net-check').innerHTML = `<div class="sys-bits"><span></span><small>Data bits</small><small>Parity</small></div>
        ${row('Sent',payloads[1])}${row('Received', sent && received)}`;
      let title = 'Predict the result';
      let note = 'The parity bit makes the number of 1s even. Will P2 pass its check? Will the sender get an ACK?';
      let tone = '';
      if (sent) {
        tone = valid && !timeout && kind !== 2 ? 'sys-ok' : 'sys-warn';
        if (!received) {
          title = 'Timeout · P2 missing';
          note = 'The receiver has no P2 to check. The sender gets no acknowledgement before its timer expires.';
        } else if (!valid) {
          title = '1 set bit · Negative acknowledgement (NAK)';
          note = 'Odd parity signals an error. The receiver discards P2 and requests another copy.';
        } else if (timeout) {
          title = 'Timeout · ACK missing';
          note = 'The receiver accepted P2 and sent an acknowledgement (ACK). It was lost, so the sender must try again.';
        } else {
          title = `${ones} set bits · Acknowledgement (ACK)`;
          note = kind === 2 ? 'Both flips escaped detection. An even number of changed bits preserves parity.' :
            retry && kind === 4 ? 'The receiver recognises a duplicate P2, skips it and sends another ACK.' :
            'P2 passes the parity check. Its ACK reaches the sender and stops the timer.';
        }
      }
      get('net-status').innerHTML = `<strong class="${tone}">${title}</strong>${note}`;
      const resend = !valid || timeout;
      next.textContent = !sent ? 'Send packets' : resend ? 'Resend P2 without a fault' : 'Start again';
      next.onclick = () => {
        step = !sent ? 1 : resend ? 2 : 0;
        draw();
      };
    }
    function restart() { step = 0; draw(); }
    function reset() { fault.value = '1'; restart(); }
    get('net-reset').onclick = reset;
    fault.onchange = restart;
    reset();
  }

  function software(root) {
    root.innerHTML = `
      <div class="sys-grid">
        <div class="sys-panel">
          <div class="sys-row"><h2>Interrupt cycle</h2><button id="irq-reset">Reset</button></div>
          <label class="sys-row">Interrupt source
            <select id="irq-source"><option>Keyboard</option><option>Printer</option></select>
          </label>
          <div id="irq-registers" class="sys-slots"></div>
          <div class="sys-track" aria-hidden="true" id="irq-track"></div>
          <div class="sys-note" id="irq-status" role="status"></div>
          <div class="sys-row"><button id="irq-back">Back</button><button id="irq-next" class="sys-primary"></button></div>
          <p>PC holds the address of the next instruction. ACC holds a working value. This simplified CPU saves both during an interrupt.</p>
        </div>
        <div class="sys-panel" id="translator-quiz">
          <div class="sys-row"><h2>Choose a translator</h2><span id="tr-score" class="sys-tag"></span></div>
          <p>Pick the tool for each task. Try again if the translation method does not match.</p>
          <div id="tr-questions"></div>
          <div class="sys-row"><button id="tr-reset">Try again</button><span id="tr-summary" role="status"></span></div>
        </div>
      </div>`;
    const source = get('irq-source');
    const next = get('irq-next');
    const previous = get('irq-back');
    let step = 0;
    function draw() {
      const keyboard = source.selectedIndex === 0;
      const handler = keyboard ? 500 : 600;
      const states = [
        [101, 42, 'Signal arrives', keyboard ? 'You press A. The keyboard controller requests an interrupt as the CPU starts ADD 1.' : 'The printer runs out of paper. Its controller requests an interrupt as the CPU starts ADD 1.'],
        [102, 43, 'Complete the instruction', 'ADD 1 increases ACC to 43. The PC now points to 102. The CPU checks the pending interrupt and accepts it.'],
        [102, 43, 'Save the program state', 'The CPU saves the return address, ACC and other essential state on the stack.'],
        [handler, 43, 'Call the interrupt service routine', `The PC switches to address ${handler}, where the ${keyboard ? 'keyboard' : 'printer'} interrupt service routine (ISR) starts.`],
        [handler+1, keyboard ? 65 : 1, 'Service the device', keyboard ? 'The routine reads the character code 65 for A into ACC and buffers the input.' : 'The routine reads status code 1 into ACC and flags the paper error for the operating system.'],
        [102, 43, 'Restore and resume', 'The saved state is restored from the stack. The original program continues at 102 with ACC back at 43.']
      ];
      const [pc, acc, title, text] = states[step];
      get('irq-registers').innerHTML = [['PC',pc],['ACC',acc],['Saved PC / ACC', step >= 2 && step <= 4 ? '102 / 43' : '—']].map(([name,val]) =>
        `<div><small>${name}</small><code>${val}</code></div>`).join('');
      get('irq-track').innerHTML = states.map((_, i) => `<span class="${i <= step ? 'sys-on' : ''}"></span>`).join('');
      get('irq-status').innerHTML = `<strong>${step+1} / ${states.length} · ${title}</strong>${text}`;
      previous.disabled = !step;
      next.textContent = step === states.length-1 ? 'Run again' : 'Next step →';
    }
    source.onchange = get('irq-reset').onclick = () => { step = 0; draw(); };
    previous.onclick = () => { step--; draw(); };
    next.onclick = () => { step = (step + 1) % 6; draw(); };
    draw();

    const methods = ['Compiler','Interpreter','Assembler'];
    const notes = [
      'A compiler translates the whole high-level program before execution.',
      'An interpreter translates and executes high-level instructions one at a time.',
      'An assembler converts assembly language mnemonics into machine code.'
    ];
    const tasks = [
      ['Run high-level instructions one at a time while debugging.', 1],
      ['Turn assembly instructions such as ADD and MOV into machine code.', 2],
      ['Translate a whole high-level program to build a standalone executable.', 0]
    ];
    const solved = new Set();
    function score() {
      get('tr-score').textContent = `${solved.size} / ${tasks.length} correct`;
      get('tr-summary').textContent = solved.size === tasks.length ? 'All three matched' : '';
    }
    function resetQuiz() {
      solved.clear();
      score();
      get('tr-questions').innerHTML = tasks.map(([text], i) =>
        `<div class="sys-question" role="group" aria-labelledby="tr-task-${i}">
          <h3 id="tr-task-${i}">${i+1}. ${text}</h3>
          <div>${methods.map(method => `<button aria-pressed="false">${method}</button>`).join('')}</div>
          <span role="status"></span>
        </div>`).join('');
      get('tr-questions').querySelectorAll('.sys-question').forEach((question,i) => {
        const buttons = question.querySelectorAll('button');
        buttons.forEach((button,j) => {
          button.onclick = () => {
            const correct = tasks[i][1] === j;
            if (correct) solved.add(i);
            else solved.delete(i);
            buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
            const result = question.querySelector('span');
            result.className = correct ? 'sys-ok' : 'sys-warn';
            result.textContent = `${correct ? 'Correct.' : 'Try again.'} ${notes[j]}`;
            score();
          };
        });
      });
    }
    get('tr-reset').onclick = resetQuiz;
    resetQuiz();
  }

  if (get('transmission')) transmission(get('transmission'));
  if (get('software')) software(get('software'));
})();
