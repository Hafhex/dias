// Local date as YYYY-MM-DD. Not toISOString(): that is UTC and shifts the day near midnight.
function dateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Accepts only an array of YYYY-MM-DD strings (import comes from a file, so don't trust it).
function validDays(x) {
  return Array.isArray(x) && x.every(s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s));
}

if (typeof module !== 'undefined') module.exports = { dateKey, validDays };

if (typeof document !== 'undefined') {
  const KEY = 'dias', THEME = 'tema';
  const $ = id => document.getElementById(id);

  let days;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!validDays(stored)) throw new Error('formato');
    days = new Set(stored);
  } catch {
    // Don't overwrite corrupt data: stop here so nothing gets saved over it.
    alert('Os dados guardados estão danificados. Importa uma cópia de segurança.');
    days = null;
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify([...days].sort()));
  navigator.storage?.persist?.(); // ask iOS not to evict our data

  // Theme: no saved choice follows the system; the button flips the theme that is showing now.
  const applyTheme = t => t ? document.documentElement.dataset.theme = t : delete document.documentElement.dataset.theme;
  applyTheme(localStorage.getItem(THEME));
  $('tema').onclick = () => {
    const cur = document.documentElement.dataset.theme ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
    const next = cur === 'escuro' ? 'claro' : 'escuro';
    localStorage.setItem(THEME, next);
    applyTheme(next);
  };

  const fmt = (d, o) => d.toLocaleDateString('pt-PT', o);
  const pretty = k => { const [y, m, d] = k.split('-'); return `${d}/${m}/${y}`; };

  function renderToday() {
    const k = dateKey(new Date());
    $('hoje').textContent = fmt(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('estado').textContent = days?.has(k) ? 'Hoje já está contado ✓' : '';
  }

  $('contar').onclick = () => {
    if (!days) return;
    const k = dateKey(new Date());
    if (days.has(k)) { $('estado').textContent = 'Hoje já estava contado ✓'; return; }
    days.add(k); save();
    $('estado').textContent = 'Dia contado ✓';
    navigator.vibrate?.(30);
  };

  let view = new Date(); view.setDate(1);

  function renderMonth() {
    const y = view.getFullYear(), m = view.getMonth();
    const today = dateKey(new Date());
    $('titulo').textContent = fmt(view, { month: 'long', year: 'numeric' });
    const g = $('grelha');
    g.replaceChildren(...['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(t => Object.assign(document.createElement('div'), { className: 'wd', textContent: t })));
    const offset = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
    for (let i = 0; i < offset; i++) g.append(document.createElement('div'));
    const n = new Date(y, m + 1, 0).getDate();
    let count = 0;
    for (let d = 1; d <= n; d++) {
      const k = dateKey(new Date(y, m, d));
      const b = document.createElement('button');
      b.textContent = d;
      const on = days?.has(k);
      if (on) { b.classList.add('on'); count++; }
      if (k === today) b.classList.add('hoje');
      b.disabled = !days || k > today; // can't mark future days
      b.setAttribute('aria-label', `${pretty(k)}${on ? ', trabalhado' : ''}`);
      b.onclick = () => {
        if (days.has(k)) { if (!confirm(`Remover ${pretty(k)}?`)) return; days.delete(k); }
        else days.add(k);
        save(); renderMonth();
      };
      g.append(b);
    }
    $('total').textContent = `${count} ${count === 1 ? 'dia trabalhado' : 'dias trabalhados'}`;
  }

  $('ant').onclick = () => { view.setMonth(view.getMonth() - 1); renderMonth(); };
  $('seg').onclick = () => { view.setMonth(view.getMonth() + 1); renderMonth(); };

  $('abrir').onclick = () => {
    const opening = $('mes').hidden;
    $('mes').hidden = !opening;
    $('principal').hidden = opening;
    $('abrir').textContent = opening ? '🏠' : '📅';
    $('abrir').setAttribute('aria-label', opening ? 'Voltar ao início' : 'Ver dias trabalhados');
    opening ? renderMonth() : renderToday();
  };

  $('exportar').onclick = async () => {
    if (!days) return;
    const file = new File([JSON.stringify([...days].sort(), null, 1)], `dias-trabalhados-${dateKey(new Date())}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch { /* user cancelled */ }
    } else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click(); URL.revokeObjectURL(a.href);
    }
  };

  $('importar').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const list = JSON.parse(await f.text());
      if (!validDays(list)) throw new Error('formato');
      days ??= new Set();
      const before = days.size;
      list.forEach(k => days.add(k)); // merge, never delete existing days
      save(); renderMonth();
      alert(`Importados ${days.size - before} dias novos.`);
    } catch {
      alert('Ficheiro inválido.');
    }
  };

  // Date may change while the app sits open in the background.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) $('mes').hidden ? renderToday() : renderMonth(); });

  renderToday();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
}
