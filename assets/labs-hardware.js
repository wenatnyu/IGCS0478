(function hardwareLabs() {
  'use strict';

  const symbols = {
    reset: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
    left: 'M20 12H4m6-6-6 6 6 6',
    right: 'M4 12h16m-6-6 6 6-6 6',
    run: 'M7 4v16l13-8z',
    pause: 'M8 5v14M16 5v14',
    flip: 'M3 8h18l-4-4M21 16H3l4 4',
    chip: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    ram: 'M3 4h18v7H3zm0 9h18v7H3zM7 7.5h1M7 16.5h1'
  };
  const icon = name => `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="${symbols[name]}"/></svg>`;
  const control = (action, label, style = '') =>
    `<button type="button" class="hw-control ${style}" data-hw="${action}">${label}</button>`;
  const reset = () => control('reset', `${icon('reset')} Reset`, 'hw-flat');
  const pad = n => String(n).padStart(2, '0');
  const hex = n => n.toString(16).toUpperCase().padStart(2, '0');
  const signed = n => n >= 128 ? n - 256 : n;

  function binaryLab(root) {
    const weights = [128, 64, 32, 16, 8, 4, 2, 1];
    const fields = [
      ['unsigned', 'Unsigned', '0 to 255', 'Enter a whole number from 0 to 255.'],
      ['signed', 'Two’s complement', '−128 to 127', 'Enter a whole number from −128 to 127.'],
      ['hex', 'Hexadecimal', '00 to FF', 'Enter one or two hex digits from 0–9 or A–F.']
    ];
    const raw = new URL(location).searchParams.get('byte');
    const initial = /^\d{1,3}$/.test(raw) && Number(raw)<256 ? Number(raw) : 182;
    let byte = initial, useSign = false;
    const nibble = start => `<div class="hw-nibble">
      ${weights.slice(start, start+4).map((weight, i) => `
        <button type="button" class="hw-bit" data-index="${start+i}">
          <span class="hw-weight">${weight}</span><span class="hw-digit"></span>
        </button>`).join('')}
      <span class="hw-hex" aria-hidden="true"></span>
    </div>`;
    root.innerHTML = `
      <div class="hw-card hw-byte">
        <div class="hw-edit">
          <div class="hw-line">
            <div class="hw-switch" role="group" aria-label="Bit weights">
              ${control('unsigned','Unsigned')}${control('signed','Signed')}
            </div>
            ${reset()}
          </div>
          <div class="hw-bits" role="group" aria-label="Toggle bits from most to least significant">
            ${nibble(0)}${nibble(4)}
          </div>
          <div class="hw-sum" aria-label="Place value calculation"></div>
          <div class="hw-actions" role="group" aria-label="Byte operations">
            ${control('shift-left',icon('left')+' Shift left')}
            ${control('shift-right','Shift right '+icon('right'))}
            ${control('invert',icon('flip')+' Invert')}
            ${control('minus','−1')}${control('plus','+1')}
          </div>
        </div>
        <div class="hw-readings">
          <h3>One byte, three readings</h3>
          ${fields.map(([id,label,bounds]) => `
            <label class="hw-field"><span>${label}<small>${bounds}</small></span>
              <input type="text" id="hw-${id}" aria-label="${label}" autocomplete="off"
                     spellcheck="false" aria-describedby="hw-input-help"
                     ${id === 'unsigned' ? 'inputmode="numeric"' : ''}>
            </label>`).join('')}
          <p id="hw-input-help" class="hw-muted" role="status"></p>
        </div>
        <div class="hw-summary" role="status">
          <strong></strong><div><span></span><samp hidden></samp></div>
        </div>
      </div>`;

    const part = selector => root.querySelector(selector);
    const bits = [...root.querySelectorAll('.hw-bit')];
    const digits = [...root.querySelectorAll('.hw-hex')];
    const inputs = [...root.querySelectorAll('input')];
    const operations = [...root.querySelectorAll('button:not([data-hw="reset"])')];
    let invalid = false, savedByte = byte, savedSign = useSign;
    const help = part('#hw-input-help');
    const display = part('.hw-summary');
    const actions = key => part(`[data-hw="${key}"]`);
    const message = (title, description, warning = false, readings = '') => {
      display.querySelector('strong').textContent = title;
      display.querySelector('span').textContent = description;
      const sample = display.querySelector('samp');
      sample.textContent = readings;
      sample.hidden = !readings;
      display.classList.toggle('hw-warn', warning);
    };
    const word = n => n.toString(2).padStart(8, '0');
    const readings = () => `${word(byte)} · Unsigned ${byte} · Signed ${signed(byte)}`.replaceAll('-', '−');
    function show(editing) {
      if (invalid) {
        operations.forEach(button => { button.disabled = false; });
        invalid = false;
      }
      actions('signed').setAttribute('aria-pressed', useSign);
      actions('unsigned').setAttribute('aria-pressed', !useSign);
      const terms = [];
      bits.forEach((button,i) => {
        const factor = i === 0 && useSign ? -128 : weights[i];
        const bit = (byte >> (7-i)) & 1;
        if (bit) terms.push(factor);
        button.querySelector('.hw-weight').textContent = factor < 0 ? '−128' : factor;
        button.querySelector('.hw-digit').textContent = bit;
        button.setAttribute('aria-label', `Bit ${7-i}, weight ${factor}, value ${bit}`);
        button.setAttribute('aria-pressed', bit === 1);
        button.classList.toggle('hw-sign', i === 0 && useSign);
      });
      digits.forEach((el,i) => { el.textContent = hex(byte)[i]; });
      const value = useSign ? signed(byte) : byte;
      const calculation = terms.length > 1 ? terms.join(' + ')
        : terms.length ? (terms[0] < 0 ? '1 × (−128)' : `1 × ${terms[0]}`) : 'All bits off';
      part('.hw-sum').textContent = `${calculation} = ${value}`.replaceAll('-', '−');
      const values = [byte,signed(byte),hex(byte)];
      inputs.forEach((input,i) => {
        if (input !== editing) input.value = values[i];
        input.removeAttribute('aria-invalid');
      });
      help.textContent = 'Change any value or tap a bit.';
      help.classList.remove('hw-error');
    }
    function explain() {
      if (useSign) {
        message('Two’s complement', (byte >= 128)
          ? `The leftmost bit contributes −128. Subtract 256 from the unsigned value of ${byte} to get ${signed(byte)}.`
          : 'The leftmost bit is 0, so the signed and unsigned readings agree.');
      } else {
        const binary = word(byte);
        message('Two nibbles', `${binary.slice(0,4)} represents ${hex(byte)[0]} and ${binary.slice(4)} represents ${hex(byte)[1]}. Each group of four bits gives one hexadecimal digit.`);
      }
    }
    function showError(input, hint) {
      // Never let a valid prefix (e.g. 25 while typing 256) look like a result.
      invalid = true;
      operations.forEach(button => { button.disabled = true; });
      bits.forEach((button,i) => {
        button.removeAttribute('aria-pressed');
        button.setAttribute('aria-label', `Bit ${7-i}, no value`);
        button.querySelector('.hw-digit').textContent = '–';
      });
      digits.forEach(el => { el.textContent = '–'; });
      part('.hw-sum').textContent = 'Waiting for a valid byte';
      for (const field of inputs) {
        if (field === input) field.setAttribute('aria-invalid', 'true');
        else {
          field.removeAttribute('aria-invalid');
          field.value = '';
        }
      }
      help.textContent = hint;
      help.classList.add('hw-error');
      message('Invalid byte', 'Edit any value, press Esc to undo the edit or choose Reset.', true);
    }
    inputs.forEach((input,i) => {
      input.addEventListener('focus', () => {
        if (!invalid) { savedByte = byte; savedSign = useSign; }
        input.select();
      });
      input.addEventListener('input', () => {
        const text = input.value.trim().replace('−','-');
        const value = i === 2 ? parseInt(text,16) : Number(text);
        const valid = i === 2 ? /^[0-9a-f]{1,2}$/i.test(text)
          : /^-?\d+$/.test(text) && (i === 1 ? value >= -128 && value <= 127 : value >= 0 && value <= 255);
        if (!valid) return showError(input, fields[i][3]);
        if (i !== 2) useSign = i === 1;
        byte = value & 255;
        show(input);
        explain();
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          if (invalid) event.stopPropagation();
          byte = savedByte;
          useSign = savedSign;
          show();
          explain();
          input.select();
        }
        if (event.key === 'Enter' && !invalid) input.blur();
      });
      input.addEventListener('blur', () => {
        if (!invalid) show();
      });
    });
    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const action = button.dataset.hw;
      const before = byte;
      if (button.classList.contains('hw-bit')) byte ^= weights[Number(button.dataset.index)];
      else if (action === 'reset') { byte = initial; useSign = false; }
      else if (action === 'unsigned' || action === 'signed') useSign = action === 'signed';
      else if (action === 'invert') byte ^= 255;
      else if (action === 'shift-left') byte = byte << 1 & 255;
      else if (action === 'shift-right') byte >>= 1;
      else if (action === 'plus' || action === 'minus') byte = (byte + (action === 'plus' ? 1 : -1)) & 255;
      show();
      if (action === 'shift-left') {
        // The bit shifted out alone cannot indicate two’s-complement overflow.
        const value = useSign ? signed(before) : before;
        const overflow = value * 2 !== (useSign ? signed(byte) : byte);
        const range = fields[useSign ? 1 : 0][2];
        const equation = `${value} × 2 = ${value * 2}`.replaceAll('-', '−');
        message(overflow ? (useSign ? 'Signed overflow' : 'Unsigned overflow') : 'Logical left shift',
          `Drop the leftmost ${before >> 7} and insert 0 on the right. ${equation}, ${overflow ? 'outside' : 'within'} the ${useSign ? 'signed' : 'unsigned'} range of ${range}.`,
          overflow, readings());
      } else if (action === 'shift-right') {
        message('Logical right shift', `Drop the rightmost ${before & 1} and insert 0 on the left. ` +
          (useSign && signed(before) < 0
            ? 'This clears the sign bit, so the result is not half the signed input.'
            : `${before} divided by 2 gives ${byte} after discarding the remainder.`), false, readings());
      } else if (action === 'invert') {
        message('Bitwise NOT', `Each 1 becomes 0 and each 0 becomes 1. In unsigned notation, 255 − ${before} = ${byte}.`);
      } else if (action === 'plus' || action === 'minus') {
        const increment = action === 'plus';
        const a = useSign ? signed(before) : before;
        const result = a + (increment ? 1 : -1);
        const stored = useSign ? signed(byte) : byte;
        const overflow = result !== stored;
        message(overflow ? 'Out of range' : (useSign ? 'Signed result' : 'Unsigned result'),
          `${a} ${increment ? '+' : '−'} 1 = ${result}. ` + (overflow
            ? `This is outside ${useSign ? '−128 to 127' : '0 to 255'}. Keeping eight bits gives ${stored}.`
            : `The result fits in ${useSign ? 'a signed' : 'an unsigned'} byte.`), overflow);
      } else explain();
    });
    show();
    explain();
  }

  // A direct-address machine. Save each register transfer so Back is deterministic,
  // even when a STORE has changed RAM. Instruction words use readable mnemonics.
  function trace(x, y) {
    const ram = ['LOAD 04', 'ADD 05', 'STORE 06', 'HALT', x, y, 0];
    const registers = {PC:0, MAR:null, MDR:null, CIR:null, ACC:0};
    const frames = [];
    let instruction = 0;
    function save(phase, operation, note, active = [], transfer = null) {
      frames.push({phase, operation, note, active, transfer, instruction,
        ram:[...ram], registers:{...registers}});
    }
    function read(phase) {
      const address = registers.MAR;
      registers.MDR = ram[address];
      save(phase, 'MDR ← RAM[MAR]',
        `The CPU sends address ${pad(address)} and a READ signal. Memory returns ${ram[address]} on the data bus.`,
        ['MAR','MDR',address], 'READ');
    }
    save('Ready', 'PC = 00', 'Predict the result in address 06. Edit the two blue values in memory, then step through the program.');
    while (registers.PC < 4) {
      instruction = registers.PC;
      registers.MAR = registers.PC;
      save('Fetch', 'MAR ← PC', `Copy the address ${pad(registers.PC)} of the next instruction into the memory address register.`, ['PC','MAR']);
      read('Fetch');
      registers.CIR = registers.MDR;
      save('Fetch', 'CIR ← MDR', `Keep ${registers.CIR} in the current instruction register. The MDR is free for another transfer.`, ['CIR','MDR']);
      registers.PC++;
      save('Fetch', 'PC ← PC + 1', `Advance the program counter to ${pad(registers.PC)}. The current instruction stays in the CIR.`, ['PC']);
      const [opcode, operand] = registers.CIR.split(' ');
      const address = Number(operand);
      const meanings = {
        LOAD: `copy the value at address ${operand} into the accumulator`,
        ADD: `add the value at address ${operand} to the accumulator`,
        STORE: `write the accumulator value to address ${operand}`,
        HALT: 'stop the program'
      };
      save('Decode', `Decode ${opcode}`, `The control unit interprets ${registers.CIR}. The instruction will ${meanings[opcode]}.`, ['CIR']);
      if (opcode === 'HALT') {
        save('Execute', 'HALT', `RAM[06] now holds ${x} + ${y} = ${ram[6]}. Execution stops before the CPU can fetch the data at address 04 as an instruction.`, ['CIR',6]);
        break;
      }
      if (opcode === 'STORE') {
        registers.MDR = registers.ACC;
        save('Execute', 'MDR ← ACC', `Prepare the value ${registers.ACC} in the memory data register for a write.`, ['MDR','ACC']);
      }
      registers.MAR = address;
      save('Execute', 'MAR ← operand', `The operand ${operand} is a memory address. Copy it from the CIR to the MAR.`, ['MAR','CIR']);
      if (opcode === 'STORE') {
        ram[address] = registers.MDR;
        save('Execute', 'RAM[MAR] ← MDR',
          `The CPU sends address ${operand}, the value ${registers.MDR} and a WRITE signal. Memory saves the result.`,
          ['MAR','MDR',address], 'WRITE');
      } else {
        read('Execute');
        if (opcode === 'LOAD') {
          registers.ACC = registers.MDR;
          save('Execute', 'ACC ← MDR', `Copy ${registers.MDR} from the memory data register into the accumulator.`, ['ACC','MDR']);
        } else {
          const previous = registers.ACC;
          registers.ACC += registers.MDR;
          save('Execute', 'ACC ← ACC + MDR', `The ALU adds ${previous} and ${registers.MDR}. The result ${registers.ACC} replaces ${previous} in the accumulator.`, ['ACC','MDR']);
        }
      }
    }
    return frames;
  }

  function cpuLab(root) {
    const labels = {
      PC:'Program counter', MAR:'Memory address register', MDR:'Memory data register',
      CIR:'Current instruction register', ACC:'Accumulator'
    };
    const buses = ['Address','Data','Control'];
    const phases = ['Fetch','Decode','Execute'];
    let frames = trace(12, 7), step = 0, timer = null;
    root.innerHTML = `<div class="hw-card hw-machine">
      <div class="hw-console">
        <div class="hw-trace">
          <span class="hw-counter"></span>
          <input type="range" min="0" max="${frames.length-1}" value="0" step="1" aria-label="Program step">
        </div>
        <div class="hw-controls">
          ${reset()}
          ${control('back',icon('left')+' Back')}
          ${control('next','Next '+icon('right'),'hw-primary')}
          ${control('play',icon('run')+' Run')}
        </div>
      </div>
      <div class="hw-board">
        <div class="hw-cpu">
          <h3>${icon('chip')} CPU <small>Registers</small></h3>
          ${Object.entries(labels).map(([key, label]) => `
            <div class="hw-register" title="${label}">
              <b>${key}</b><small>${label}</small><span id="hw-${key}"></span>
            </div>`).join('')}
        </div>
        <div class="hw-buses">
          <h3>System buses</h3>
          ${buses.map(name => `<div class="hw-bus">
            <span>${name}</span>
            <div class="hw-wire" aria-hidden="true"></div>
            <b></b>
          </div>`).join('')}
        </div>
        <div class="hw-ram">
          <h3>${icon('ram')} RAM <small>Address / contents</small></h3>
          ${frames[0].ram.map((value,i) => `
            <div class="hw-memory">
              <span>${pad(i)}</span>
              ${i === 4 || i === 5 ?
                `<input id="hw-ram-${i}" type="text" aria-label="Data at address ${pad(i)}" aria-describedby="hw-guide" autocomplete="off" inputmode="numeric" maxlength="2" value="${value}">` :
                `<b>${value}</b>`}
            </div>`).join('')}
        </div>
      </div>
      <div class="hw-step" role="status">
        <div class="hw-phases"><strong class="hw-instruction"></strong>
          ${phases.map(phase=>`<span>${phase}</span>`).join('')}
        </div>
        <div class="hw-summary"><strong></strong><span></span></div>
      </div>
      <div class="hw-guide" id="hw-guide">
        <div class="hw-muted">Use whole numbers from 0 to 99. Reset the trace to edit them. Instructions are shown as mnemonics.</div>
        <details><summary>Register key</summary><dl>${Object.entries(labels).map(([key, label])=>`<div><dt>${key}</dt><dd>${label}</dd></div>`).join('')}</dl></details>
      </div>
    </div>`;

    const part = selector => root.querySelector(selector);
    const action = key => part(`[data-hw="${key}"]`);
    const inputs = [...root.querySelectorAll('.hw-memory input')];
    const memory = [...root.querySelectorAll('.hw-memory')];
    const wires = [...root.querySelectorAll('.hw-bus')];
    const stages = [...root.querySelectorAll('.hw-phases span')];
    const slider = part('input[type=range]');
    const detail = part('.hw-step .hw-summary');
    const play = action('play');
    function draw() {
      const end = frames.length - 1;
      const {registers, ram, phase, active, transfer, instruction, operation, note} = frames[step];
      const invalid = inputs.some(input => input.hasAttribute('aria-invalid'));
      part('.hw-counter').textContent = `Step ${step} / ${end}`;
      slider.value = step;
      slider.disabled = invalid;
      slider.setAttribute('aria-valuetext', `Step ${step} of ${end}. ${phase}. ${operation}`);
      action('back').disabled = step === 0 || invalid;
      action('next').disabled = step === end || invalid;
      play.disabled = step === end || invalid;
      play.innerHTML = timer ? icon('pause')+' Pause' : icon('run')+' Run';
      part('.hw-instruction').textContent = step === 0 ? 'Ready' : `Instruction ${instruction+1} / 4`;
      stages.forEach((el, i) => {
        if (phases[i] === phase) el.setAttribute('aria-current','step');
        else el.removeAttribute('aria-current');
      });
      Object.entries(registers).forEach(([key, value]) => {
        const output = part('#hw-'+key);
        output.textContent = value === null ? '—' : key === 'PC' || key === 'MAR' ? pad(value) : value;
        output.parentElement.classList.toggle('hw-active',active.includes(key));
      });
      inputs.forEach(input => { input.readOnly = step !== 0; });
      memory.forEach((row,i) => {
        const output = row.querySelector('b');
        if (output) output.textContent = ram[i];
        row.classList.toggle('hw-active',active.includes(i));
        row.classList.toggle('hw-current',step !== 0 && i === instruction);
      });
      const signals = [pad(registers.MAR), registers.MDR, transfer];
      wires.forEach((wire,i) => {
        const incoming = transfer === 'READ' && i === 1;
        wire.classList.toggle('hw-live', Boolean(transfer));
        wire.classList.toggle('hw-return', incoming);
        wire.querySelector('b').textContent = transfer ? signals[i] : '—';
        wire.setAttribute('aria-label', buses[i] + (transfer ?
          ` bus, ${signals[i]}, ${incoming ? 'to CPU' : 'to memory'}` : ' bus idle'));
      });
      detail.querySelector('strong').textContent = invalid ? 'Check data' : operation;
      detail.querySelector('span').textContent = invalid ? 'Enter a whole number from 0 to 99 in each blue field to begin.' : note;
      detail.classList.toggle('hw-warn', invalid);
    }

    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function goTo(index, auto = false) {
      if (!auto || index === frames.length-1) stop();
      step = Math.max(0,Math.min(index,frames.length-1));
      draw();
    }
    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      switch (button.dataset.hw) {
        case 'back': goTo(step-1); break;
        case 'next': goTo(step+1); break;
        case 'reset':
          inputs.forEach((input,i) => {
            input.value = frames[0].ram[i+4];
            input.removeAttribute('aria-invalid');
          });
          goTo(0);
          break;
        case 'play':
          if (timer) { stop(); draw(); }
          else {
            timer = setInterval(() => goTo(step+1, true), 2100);
            goTo(step+1, true);
          }
          break;
      }
    });
    slider.addEventListener('input', () => goTo(Number(slider.value)));
    inputs.forEach(input => {
      input.addEventListener('focus', () => { if (!input.readOnly) input.select(); });
      input.addEventListener('input', () => {
        if (input.readOnly) return;
        if (/^\d{1,2}$/.test(input.value)) input.removeAttribute('aria-invalid');
        else input.setAttribute('aria-invalid','true');
        if (inputs.every(field => !field.hasAttribute('aria-invalid'))) {
          frames = trace(...inputs.map(el=>Number(el.value)));
        }
        draw();
      });
      input.addEventListener('blur', () => {
        if (/^\d{1,2}$/.test(input.value)) input.value = Number(input.value);
      });
    });
    // Keep an unattended demonstration from continuing in another lab or tab.
    function pauseIfHidden() {
      if (timer && (document.hidden || root.hidden || !root.getClientRects().length)) {
        stop();
        draw();
      }
    }
    document.addEventListener('visibilitychange', pauseIfHidden);
    new MutationObserver(pauseIfHidden).observe(root,{attributes:true,attributeFilter:['hidden','class','style']});
    draw();
  }


  function mediaLab(root) {
    const image = [
      ['width','Width · px',1280,16384],['height','Height · px',720,16384],
      ['depth','Bits per pixel',24,[1,2,4,8,12,16,24,32]]
    ];
    const sound = [
      ['rate','Samples per second',44100,192000],['seconds','Duration · s',10,3600],
      ['resolution','Bits per sample',16,[8,12,16,24,32]],['channels','Channels',2,[1,2]]
    ];
    const field = ([key, title, initial, values]) => {
      const select = Array.isArray(values);
      const content = select ? `<select id="hw-${key}">${values.map(v=>
        `<option value="${v}" ${v===initial?'selected':''}>${key==='channels' ? v===1?'1 · Mono':'2 · Stereo' : v}</option>`).join('')}</select>`
        : `<input type="number" id="hw-${key}" min="1" max="${values}" step="1" value="${initial}" inputmode="numeric" required>`;
      return `<label>${title}${content}</label>`;
    };
    root.innerHTML = `<div class="hw-card hw-media">
      <div class="hw-line">
        <div class="hw-switch" role="group" aria-label="Media type">
          ${control('bitmap','Bitmap')}${control('sound','Sound')}
        </div>${reset()}
      </div>
      <div class="hw-size-parameters">
        <div class="hw-image-values">${image.map(field).join('')}</div>
        <div class="hw-sound-values" hidden>${sound.map(field).join('')}</div>
        <p class="hw-muted">Assume uncompressed data, no file headers and no padding between rows or samples.</p>
      </div>
      <div class="hw-size-output" role="status">
        <div class="hw-picture"></div>
        <div class="hw-stats"></div>
      </div>
      <div class="hw-summary"><strong>Calculation</strong><span></span></div>
    </div>`;
    const get = selector => root.querySelector(selector);
    const format = n => n.toLocaleString('en-US',{maximumSignificantDigits:6});
    const count = n => n.toLocaleString('en-US');
    const unit = n => (Number(format(n).replaceAll(',','')) !== n ? '≈ ' : '') + format(n);
    let audio = false;
    const chart = values => {
      if (!audio) {
        const [w,h,bits] = values;
        const factor = Math.min(220/w,104/h);
        const width = w*factor, height = h*factor;
        const x = 150 - width/2, y = 64 - height/2;
        return `<svg viewBox="0 0 354 160" role="img" aria-label="Bitmap proportions">
          <rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#e7edff" stroke="#3654d4"/>
          <path d="M${x} 128v5h${width}v-5 M274 ${y}h5v${height}h-5" stroke="#78839a" fill="none"/>
          <text x="150" y="151">${w} px</text><text x="316" y="69">${h} px</text>
        </svg><span>${count(w*h)} pixels · ${bits} bits each</span>`;
      }
      // Draw samples of an illustrative 1 kHz signal for one millisecond.
      const [rate,seconds,,channels] = values;
      const samples = Math.ceil(rate/1000);
      const rows = Array.from({length:channels},(_,c) => {
        const middle = channels === 1 ? 80 : 43+74*c;
        const amp = channels===1 ? 53 : 27;
        const y = t => middle-amp*Math.sin(2*Math.PI*t+c*.55);
        const line = Array.from({length:101},(_,i)=>`${i===0?'M':'L'}${20+3*i} ${y(i/100)}`).join('');
        const dots = Array.from({length:samples},(_,i)=>{
          const f = i*1000/rate;
          return `<circle cx="${20+300*f}" cy="${y(f)}" r="${samples>100?1.1:2.7}" fill="#3654d4"/>`;
        }).join('');
        return `<path d="M20 ${middle}H320" stroke="#d4dbe9"/><path d="${line}" fill="none" stroke="#94a7e5" stroke-width="1.8"/>${dots}`;
      }).join('');
      return `<svg viewBox="0 0 340 160" role="img" aria-label="First millisecond of a sample 1 kHz tone">${rows}</svg>
        <span>1 ms example · ${count(rate*seconds)} samples per channel in ${seconds} s</span>`;
    };
    function update() {
      const data = audio ? sound : image;
      get('.hw-image-values').hidden = audio;
      get('.hw-sound-values').hidden = !audio;
      get('[data-hw=bitmap]').setAttribute('aria-pressed', !audio);
      get('[data-hw=sound]').setAttribute('aria-pressed', audio);
      const numbers = data.map(([key])=>Number(get('#hw-'+key).value));
      const invalid = data.find(([key])=> !get('#hw-'+key).validity.valid);
      const note = get('.hw-summary span');
      get('.hw-summary').classList.toggle('hw-warn', Boolean(invalid));
      if (invalid) {
        note.textContent = `${invalid[1]} requires a whole number between 1 and ${count(invalid[3])}.`;
        get('.hw-picture').replaceChildren();
        get('.hw-stats').textContent = 'Check the highlighted value.';
        return;
      }
      const bits = numbers.reduce((a,b)=>a*b,1);
      const bytes = Math.ceil(bits/8);
      get('.hw-picture').innerHTML = chart(numbers);
      get('.hw-stats').innerHTML = [
        [count(bits),'bits'],[count(bytes),'bytes'],[unit(bytes/1024),'KiB'],[unit(bytes/1048576),'MiB']
      ].map(([value,label]) => `<div><b>${value}</b><span>${label}</span></div>`).join('');
      const factors = audio ? 'Sample rate × seconds × bits per sample × channels' : 'Width × height × bits per pixel';
      note.textContent = `${factors} gives ${numbers.map(count).join(' × ')} = ${count(bits)} bits. Divide by 8 for bytes${bits % 8 ? ' and round up to a whole byte' : ''}, then by 1,024 for KiB.`;
    }
    root.addEventListener('input',update);
    root.addEventListener('click',e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.hw === 'reset') {
        for (const [id,,initial] of (audio ? sound : image)) get('#hw-'+id).value = initial;
      } else audio = btn.dataset.hw === 'sound';
      update();
    });
    update();
  }

  function controlLab(root) {
    const dial = (name,title,min,max,initial) => `<label class="hw-dial">${title}
      <output for="hw-${name}"></output>
      <input id="hw-${name}" type="range" min="${min}" max="${max}" value="${initial}" aria-label="${title}">
      <small>${min} °C</small><small>${max} °C</small>
    </label>`;
    root.innerHTML = `<div class="hw-card hw-control-system">
      <div class="hw-line"><h3>Greenhouse ventilation</h3>${reset()}</div>
      <div class="hw-parameters">
        ${dial('temp','Air temperature',10,45,28)}
        ${dial('limit','Fan threshold',15,40,25)}
        <div class="hw-boundary">
          <span class="hw-muted">Test the boundary</span>
          ${control('below','Below')}${control('equal','Equal')}${control('above','Above')}
        </div>
      </div>
      <div class="hw-chain">
        <div class="hw-node">
          <h3>Sensor</h3>
          <svg viewBox="0 0 48 64" aria-hidden="true">
            <path d="M17 39V11a7 7 0 1 1 14 0v28a12 12 0 1 1-14 0ZM34 12h6m-6 8h4m-4 8h6"/>
            <path class="hw-mercury" d="M24 49V20" stroke-width="6"/>
            <circle cx="24" cy="49" r="6" fill="currentColor"/>
          </svg>
          <b class="hw-reading"></b>
        </div>
        <span class="hw-link">${icon('right')}</span>
        <div class="hw-node">
          <h3>Controller</h3>
          ${icon('chip')}
          <b class="hw-test"></b>
        </div>
        <span class="hw-link">${icon('right')}</span>
        <div class="hw-node">
          <h3>Fan motor</h3>
          <svg viewBox="0 0 64 64" class="hw-fan" aria-hidden="true">
            <circle cx="32" cy="32" r="28"/>
            <g>
              ${[0,90,180,270].map(d=>`<path d="M32 27Q26 19 31 13C37 7 52 17 43 21Q37 23 36 29Z" transform="rotate(${d} 32 32)" fill="currentColor"/>`).join('')}
              <circle cx="32" cy="32" r="5" fill="currentColor"/>
            </g>
          </svg>
          <b class="hw-state"></b>
        </div>
      </div>
      <div class="hw-summary" role="status"><strong></strong><span></span></div>
    </div>`;
    const get = selector => root.querySelector(selector);
    const temp = get('#hw-temp'), threshold = get('#hw-limit');
    function update() {
      const t = Number(temp.value), limit = Number(threshold.value);
      const on = t > limit;
      for (const input of [temp, threshold]) {
        get(`output[for="${input.id}"]`).textContent = input.value + ' °C';
        input.setAttribute('aria-valuetext', input.value + ' degrees Celsius');
      }
      get('.hw-chain').classList.toggle('hw-on',on);
      get('.hw-mercury').setAttribute('d', `M24 49V${41-(t-10)*.85}`);
      get('.hw-reading').textContent = t+' °C';
      get('.hw-test').textContent = `${t} > ${limit} ?`;
      get('.hw-state').textContent = on ? 'ON' : 'OFF';
      get('.hw-summary strong').textContent = on ? 'TRUE · Fan on' : 'FALSE · Fan off';
      get('.hw-summary span').textContent = `${t} °C is ${on?'above':t===limit?'equal to':'below'} ${limit} °C. ` +
        (on ? 'The controller switches on the motor to ventilate the greenhouse. Reduce the reading to simulate cooling.'
             : 'The controller switches the motor off. Only a reading strictly above the threshold starts the fan.');
    }
    root.addEventListener('input', update);
    root.addEventListener('click',event=>{
      const btn = event.target.closest('button');
      if (!btn) return;
      const key = btn.dataset.hw;
      if (key === 'reset') {
        temp.value = temp.defaultValue;
        threshold.value = threshold.defaultValue;
      } else temp.value = Number(threshold.value)+({below:-1,equal:0,above:1})[key];
      update();
    });
    update();
  }
  const mediaRoot = document.getElementById('media');
  const controlRoot = document.getElementById('control');
  if (mediaRoot) mediaLab(mediaRoot);
  if (controlRoot) controlLab(controlRoot);


  const binaryRoot = document.getElementById('binary');
  const cpuRoot = document.getElementById('cpu');
  if (binaryRoot) binaryLab(binaryRoot);
  if (cpuRoot) cpuLab(cpuRoot);
})();
