(function () {
  const THEME_KEY = 'hkdse_b4_ws_theme_v1';
  const SUMMARY_KEY = 'hkdse_b4_ws_summary_v1';

  // 1. Theme Initialization
  const themeBtn = document.getElementById('btn-theme');
  try {
    if (localStorage.getItem(THEME_KEY) === 'dark') {
      document.body.classList.add('dark');
      if (themeBtn) themeBtn.textContent = '☀️ Light';
    }
  } catch (_) {}

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const dark = document.body.classList.toggle('dark');
      themeBtn.textContent = dark ? '☀️ Light' : '🌙 Dark';
      try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (_) {}
    });
  }

  // Only run worksheet engine if page has data-chapter
  const chapterKey = document.body.dataset.chapter;
  if (!chapterKey) return;

  const STORE_KEY = 'hkdse_b4_ws_data_' + chapterKey;
  const fields = Array.from(document.querySelectorAll('input.blank, select.blank-select'));
  const scoreDisplay = document.getElementById('score-display');
  const nameEl = document.getElementById('meta-name');
  const classEl = document.getElementById('meta-class');
  const dateEl = document.getElementById('meta-date');

  function updateSummary(filledCount, scoreVal) {
    try {
      const summary = JSON.parse(localStorage.getItem(SUMMARY_KEY) || '{}');
      const prev = summary[chapterKey] || {};
      summary[chapterKey] = {
        total: fields.length,
        filled: filledCount,
        score: scoreVal !== undefined ? scoreVal : prev.score,
        updated: new Date().toISOString().slice(0, 10)
      };
      localStorage.setItem(SUMMARY_KEY, JSON.stringify(summary));
    } catch (_) {}
  }

  function countFilled() {
    return fields.filter(f => f.value.trim() !== '').length;
  }

  function loadSaved() {
    let data = {};
    try { data = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) {}
    fields.forEach(f => {
      if (data[f.dataset.id] !== undefined) f.value = data[f.dataset.id];
    });
    if (nameEl && data._name) nameEl.value = data._name;
    if (classEl && data._class) classEl.value = data._class;
    if (dateEl) dateEl.value = data._date || new Date().toISOString().slice(0, 10);
    if (scoreDisplay) scoreDisplay.textContent = `Blanks: ${countFilled()} / ${fields.length}`;
    updateSummary(countFilled(), undefined);
  }

  function saveAll(scoreVal) {
    const data = {
      _name: nameEl ? nameEl.value : '',
      _class: classEl ? classEl.value : '',
      _date: dateEl ? dateEl.value : ''
    };
    fields.forEach(f => { data[f.dataset.id] = f.value; });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (_) {}
    updateSummary(countFilled(), scoreVal);
  }

  loadSaved();

  fields.forEach(f => {
    const ev = f.tagName === 'SELECT' ? 'change' : 'input';
    f.addEventListener(ev, () => {
      f.classList.remove('correct', 'wrong');
      const old = f.parentElement.querySelector('.inline-correction');
      if (old) old.remove();
      if (scoreDisplay) scoreDisplay.textContent = `Blanks: ${countFilled()} / ${fields.length}`;
      saveAll(undefined);
    });
  });

  [nameEl, classEl, dateEl].forEach(el => {
    if (el) el.addEventListener('input', () => saveAll(undefined));
  });

  // 2. Smart Normalization & Grading
  function norm(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[×✕]/g, '*')
      .replace(/[−–—]/g, '-')
      .replace(/₂/g, '2')
      .replace(/₃/g, '3')
      .replace(/₁/g, '1')
      .replace(/Ω/g, 'ohm')
      .replace(/\s+/g, ' ');
  }

  function checkAll() {
    let correct = 0;
    fields.forEach(f => {
      const userVal = norm(f.value);
      const accepted = (f.dataset.ans || '').split('|').map(norm);
      const old = f.parentElement.querySelector('.inline-correction');
      if (old) old.remove();

      const ok = userVal !== '' && accepted.some(a =>
        a === userVal || a.replace(/\s+/g, '') === userVal.replace(/\s+/g, '')
      );

      f.classList.remove('correct', 'wrong');
      if (ok) {
        f.classList.add('correct');
        correct++;
      } else {
        f.classList.add('wrong');
        const primary = (f.dataset.ans || '').split('|')[0];
        const span = document.createElement('span');
        span.className = 'inline-correction';
        span.textContent = `(${primary})`;
        f.parentElement.appendChild(span);
      }
    });
    if (scoreDisplay) scoreDisplay.textContent = `Score: ${correct} / ${fields.length}`;
    saveAll(correct);
  }

  const checkBtn = document.getElementById('btn-check-all');
  if (checkBtn) checkBtn.addEventListener('click', checkAll);

  // 3. Teacher Answer Key Toggle
  const teacherBtn = document.getElementById('btn-teacher-mode');
  if (teacherBtn) {
    teacherBtn.addEventListener('click', () => {
      const active = document.body.classList.toggle('teacher-mode');
      teacherBtn.classList.toggle('btn-teacher-active', active);
      teacherBtn.textContent = active ? '🍎 Teacher Key: ON' : '🍎 Teacher Key: OFF';
    });
  }

  // 4. Reset
  const resetBtn = document.getElementById('btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      fields.forEach(f => {
        f.value = '';
        f.classList.remove('correct', 'wrong');
        const old = f.parentElement.querySelector('.inline-correction');
        if (old) old.remove();
      });
      if (scoreDisplay) scoreDisplay.textContent = `Blanks: 0 / ${fields.length}`;
      saveAll(0);
    });
  }

  // 5. Print
  const printBtn = document.getElementById('btn-print');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  // 6. Hint & Model Solution Toggles
  document.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const el = document.getElementById(btn.dataset.toggle);
      if (el) el.classList.toggle('hidden');
    });
  });

  // 7. Multi-Canvas Drawing Pad Binder
  document.querySelectorAll('.canvas-shell').forEach(shell => {
    const canvas = shell.querySelector('canvas.draw-pad');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let drawing = false;
    let penColor = '#0f172a';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: (cx - rect.left) * sx, y: (cy - rect.top) * sy };
    }

    function start(e) {
      e.preventDefault();
      drawing = true;
      const p = getPos(e);
      ctx.strokeStyle = penColor;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    }
    function move(e) {
      if (!drawing) return;
      e.preventDefault();
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    function stop() { drawing = false; }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', stop);

    shell.querySelectorAll('.pen-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        penColor = dot.dataset.color;
        shell.querySelectorAll('.pen-dot').forEach(d => d.classList.toggle('active', d === dot));
      });
    });

    const clearBtn = shell.querySelector('.btn-canvas-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => ctx.clearRect(0, 0, canvas.width, canvas.height));
    }
  });
})();
