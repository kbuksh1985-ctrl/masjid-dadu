/* Masjid Dadu site. Reads data/*.json, works out every figure with MasjidCalc, and renders with textContent only. */
(function () {
  'use strict';
  var I18N = window.MASJID_I18N, Calc = window.MasjidCalc;
  var LANGS = ['rur', 'en', 'ur', 'ar'];
  var FILES = ['campaign', 'phases', 'materials', 'donations', 'expenses', 'updates'];
  var PAGE = 20;
  var DOC_RE = /^receipts\/[\w.\-]+\.(jpe?g|png|webp|pdf)$/i;
  var ICONS = { bag: 'i-bag', tiles: 'i-tiles', ceiling: 'i-ceiling', paint: 'i-paint', fan: 'i-fan', window: 'i-window', tap: 'i-tap', speaker: 'i-speaker' };
  var SITE = 'https://kbuksh1985-ctrl.github.io/masjid-dadu/';
  var WA = '923213458570';

  var lang = pickLang(), data = null, R = null;
  var state = { amount: null, purpose: 'general', donShown: PAGE };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }

  /* ---------- language ---------- */
  function pickLang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS.indexOf(q) >= 0) return q;
    try { var s = localStorage.getItem('masjidLang'); if (s && LANGS.indexOf(s) >= 0) return s; } catch (e) {}
    var n = (navigator.language || '').toLowerCase();
    if (n.indexOf('ar') === 0) return 'ar';
    if (n.indexOf('en') === 0 && n !== 'en-pk' && n !== 'en-in') return 'en';
    return 'rur';
  }
  function t(key, vars) {
    var s = I18N[lang] && key in I18N[lang] ? I18N[lang][key] : (I18N.en[key] !== undefined ? I18N.en[key] : (I18N.rur[key] !== undefined ? I18N.rur[key] : key));
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function L(obj) { if (!obj) return ''; return obj[lang] || obj.en || obj.rur || ''; }
  /* **bold** -> <b>, everything else as plain text. */
  function setRich(node, str) {
    clear(node);
    node.hidden = str === '';
    String(str).split('**').forEach(function (part, i) {
      if (!part) return;
      node.appendChild(i % 2 ? el('b', null, part) : document.createTextNode(part));
    });
  }
  function loadFont(l) {
    if (l !== 'ur' || $('fontUr')) return;
    var k = document.createElement('link');
    k.id = 'fontUr'; k.rel = 'stylesheet';
    k.href = 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;700&display=swap';
    document.head.appendChild(k);
  }
  function applyLang() {
    var d = I18N[lang];
    document.documentElement.lang = d._html;
    document.documentElement.dir = d._dir;
    document.title = t('meta.title');
    document.querySelectorAll('[data-i18n]').forEach(function (n) { setRich(n, t(n.getAttribute('data-i18n'))); });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (n) { n.placeholder = t(n.getAttribute('data-i18n-ph')); });
    $('langSel').value = lang;
    loadFont(lang);
    try { localStorage.setItem('masjidLang', lang); } catch (e) {}
    if (data) renderAll();
    renderShare();
  }

  /* ---------- formatting ---------- */
  function num(n) { return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n); }
  function pkr(n) { return 'PKR ' + num(n); }
  function fmtDate(s) {
    if (!s) return t('upd.earlier');
    var p = s.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, p[2] ? +p[2] : 1));
    var o = p[2] ? { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } : { month: 'long', year: 'numeric', timeZone: 'UTC' };
    try { return new Intl.DateTimeFormat(I18N[lang]._locale, o).format(d); } catch (e) { return s; }
  }
  function stat(key, value, awaiting, txt) {
    var b = el('div', 'stat');
    b.appendChild(el('span', 'k', t(key)));
    var v = el('span', 'v' + (awaiting ? ' aw' : '') + (txt ? ' txt' : ''), awaiting ? t('dash.awaitingShort') : value);
    b.appendChild(v);
    return b;
  }
  function itemById(id) { var a = data.materials.items; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function phaseById(id) { var a = data.phases.phases; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function purposeName(p) { if (!p || p === 'general') return t('sp.general'); var it = itemById(p); return it ? L(it.title) : p; }
  function phaseName(id) { var p = phaseById(id); return p ? L(p.title) : (id || ''); }
  function pic(name, alt, cls) {
    var pc = document.createElement('picture');
    var s = document.createElement('source'); s.type = 'image/webp'; s.srcset = 'img/webp/' + name + '.webp'; pc.appendChild(s);
    var im = document.createElement('img'); im.src = 'img/' + name + '.jpg'; im.alt = alt || ''; im.loading = 'lazy'; im.width = 720; im.height = 1280; if (cls) im.className = cls;
    pc.appendChild(im); return pc;
  }
  function svgIcon(id) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
    s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.appendChild(u); return s;
  }

  /* ---------- hero + cement ---------- */
  function renderCement() {
    var c = R.itemOf('cement'); if (!c) return;
    var covered = Math.min(c.required || 0, Math.max(c.coveredQty, c.purchased));
    var total = c.required || 0;
    $('heroMeter').hidden = false;
    $('heroCement').textContent = t('hero.cement', { n: num(covered), total: num(total) });
    $('heroPct').textContent = (c.pct || 0) + '%';
    $('heroBar').style.width = (c.pct || 0) + '%';
    $('heroUpdated').textContent = t('hero.updated', { date: fmtDate(data.campaign.lastUpdated) });

    var bags = clear($('bags'));
    bags.setAttribute('aria-label', t('hero.cement', { n: num(covered), total: num(total) }));
    for (var i = 0; i < total; i++) {
      var f = Math.max(0, Math.min(1, covered - i));
      var b = el('div', 'bag' + (i < c.delivered ? ' delivered' : '') + (f >= 1 ? ' full' : ''));
      var fill = el('i', 'fill'); fill.style.height = (i < c.delivered ? 100 : f * 100) + '%';
      b.appendChild(fill); b.appendChild(el('span', null, String(i + 1)));
      bags.appendChild(b);
    }
    var st = clear($('campStats'));
    st.appendChild(stat('camp.required', num(total) + ' ' + L(itemById('cement').unit)));
    st.appendChild(stat('camp.covered', num(covered)));
    st.appendChild(stat('camp.purchased', num(c.purchased)));
    st.appendChild(stat('camp.delivered', num(c.delivered)));
    st.appendChild(stat('camp.remaining', num(c.remainingQty)));
    st.appendChild(stat('camp.cost', c.unitCost ? pkr(c.unitCost) : '', !c.unitCost));
    if (c.unitCost) st.appendChild(stat('camp.total', pkr(c.totalCost)));
    if (c.moneyPKR && !c.unitCost) st.appendChild(stat('dash.received', pkr(c.moneyPKR)));
    setRich($('campNote'), c.complete ? t('camp.done') : t('camp.note'));
    $('galiImg').alt = L(phaseById('P1').title);
  }

  /* ---------- dashboard ---------- */
  function renderDash() {
    var cur = R.currentPhase, ps = cur ? R.phaseOf(cur.id) : null;
    var st = clear($('dashStats'));
    st.appendChild(stat('dash.phase', cur ? L(cur.title) : '', false, true));
    st.appendChild(stat('dash.status', t('st.' + (cur ? cur.status : data.campaign.status)), false, true));
    st.appendChild(stat('dash.target', ps && ps.target ? pkr(ps.target) : '', !(ps && ps.target)));
    st.appendChild(stat('dash.received', pkr(R.received)));
    st.appendChild(stat('dash.spent', pkr(R.expenditure)));
    st.appendChild(stat('dash.balance', pkr(R.balance)));
    st.appendChild(stat('dash.remaining', ps && ps.target ? pkr(ps.remaining) : '', !(ps && ps.target)));
    st.appendChild(stat('dash.pct', ps && ps.pct !== null ? Math.min(100, ps.pct) + '%' : '', !(ps && ps.pct !== null)));
    st.appendChild(stat('dash.updated', fmtDate(data.campaign.lastUpdated), false, true));
    if (R.inKindCount) st.appendChild(stat('dash.inKind', num(R.inKindCount)));
    $('dashBar').style.width = (ps && ps.pct ? Math.min(100, ps.pct) : 0) + '%';
  }

  /* ---------- phases ---------- */
  function renderPhases() {
    var dl = clear($('doneList'));
    data.campaign.completedWork.forEach(function (w) {
      var d = el('div', 'done'); d.appendChild(pic(w.img, L(w.title))); d.appendChild(el('p', null, L(w.title))); dl.appendChild(d);
    });
    var pl = clear($('phaseList')), n = data.phases.phases.length;
    data.phases.phases.slice().sort(function (a, b) { return a.order - b.order; }).forEach(function (p) {
      var s = R.phaseOf(p.id);
      var c = el('article', 'card phase' + (p.id === data.campaign.currentPhase ? ' current' : ''));
      var h = el('div', 'head');
      h.appendChild(el('span', 'n', p.order + ' / ' + n));
      h.appendChild(el('span', 'pill ' + p.status, t('st.' + p.status)));
      c.appendChild(h);
      c.appendChild(el('h3', null, L(p.title)));
      c.appendChild(el('p', 'small muted', L(p.desc)));
      var d = el('dl');
      d.appendChild(el('dt', null, t('phase.target'))); d.appendChild(el('dd', null, s.target ? pkr(s.target) : t('dash.awaitingShort')));
      if (s.received || s.target) { d.appendChild(el('dt', null, t('phase.received'))); d.appendChild(el('dd', null, pkr(s.received))); }
      if (s.spent) { d.appendChild(el('dt', null, t('phase.spent'))); d.appendChild(el('dd', null, pkr(s.spent))); }
      c.appendChild(d);
      if (s.pct !== null) { var bar = el('div', 'bar light'); var i = el('i'); i.style.width = Math.min(100, s.pct) + '%'; bar.appendChild(i); c.appendChild(bar); }
      pl.appendChild(c);
    });
  }

  /* ---------- sponsor ---------- */
  function renderItems() {
    var box = clear($('itemList'));
    data.materials.items.forEach(function (it) {
      var s = R.itemOf(it.id);
      var c = el('article', 'card item'); c.setAttribute('aria-current', state.purpose === it.id ? 'true' : 'false');
      var ic = el('div', 'ic'); ic.appendChild(svgIcon(ICONS[it.icon] || 'i-mosque')); c.appendChild(ic);
      c.appendChild(el('h3', null, L(it.title)));
      c.appendChild(el('p', 'small', L(it.desc) + ' · ' + phaseName(it.phase)));
      c.appendChild(el('p', 'meta', t('sp.qty') + ': ' + (s.required ? num(s.required) + ' ' + L(it.unit) : t('sp.qtyUnknown'))));
      c.appendChild(el('p', 'meta', t('sp.cost') + ': ' + (s.unitCost ? pkr(s.unitCost) : t('sp.costUnknown'))));
      if (s.pct !== null && s.pct > 0) { var bar = el('div', 'bar light'); var i = el('i'); i.style.width = s.pct + '%'; bar.appendChild(i); c.appendChild(bar); }
      var b = el('a', 'btn btn-primary btn-sm', t('sp.btn')); b.href = '#donate'; b.setAttribute('data-purpose', it.id); c.appendChild(b);
      box.appendChild(c);
    });
    var g = el('article', 'card item');
    var gi = el('div', 'ic'); gi.appendChild(svgIcon('i-mosque')); g.appendChild(gi);
    g.appendChild(el('h3', null, t('sp.general'))); g.appendChild(el('p', 'small', t('sp.generalDesc')));
    var gb = el('a', 'btn btn-ghost btn-sm', t('sp.btn')); gb.href = '#donate'; gb.setAttribute('data-purpose', 'general'); g.appendChild(gb);
    box.appendChild(g);
  }

  /* ---------- donate ---------- */
  function renderAmounts() {
    var box = clear($('amounts'));
    (data ? data.campaign.suggestedAmountsPKR : [5, 10, 100, 500, 1000, 5000]).forEach(function (a) {
      var b = el('button', 'chip', 'PKR ' + num(a)); b.type = 'button';
      b.setAttribute('aria-pressed', state.amount === a && !$('customAmt').value ? 'true' : 'false');
      b.addEventListener('click', function () { state.amount = a; $('customAmt').value = ''; renderAmounts(); updateWa(); });
      box.appendChild(b);
    });
  }
  function setPurpose(p) {
    state.purpose = p || 'general';
    $('purposeName').textContent = purposeName(state.purpose);
    $('purposeClear').hidden = state.purpose === 'general';
    if (data) renderItems();
    updateWa();
  }
  function updateWa() {
    var amt = state.amount ? pkr(state.amount) : t('don.waAmountAny');
    var msg = t('don.waMsg', { amount: amt, purpose: purposeName(state.purpose) });
    $('waConfirm').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
  }
  function initTabs() {
    var tabs = [$('tab-pk'), $('tab-ab')];
    function sel(i, focus) {
      tabs.forEach(function (tb, k) {
        tb.setAttribute('aria-selected', k === i ? 'true' : 'false'); tb.tabIndex = k === i ? 0 : -1;
        $(tb.getAttribute('aria-controls')).hidden = k !== i;
      });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (tb, i) {
      tb.addEventListener('click', function () { sel(i); });
      tb.addEventListener('keydown', function (e) {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return;
        e.preventDefault(); sel(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : (i + 1) % 2, true);
      });
    });
    // Visitors outside Pakistan land on the "abroad" tab.
    try { var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; if (tz && tz !== 'Asia/Karachi') sel(1); } catch (e) {}
  }

  /* ---------- copy ---------- */
  function copyText(text, btn) {
    function done() {
      var s = btn.nextElementSibling;
      if (s && s.classList.contains('copied')) { s.textContent = t('don.copied'); s.classList.add('show'); setTimeout(function () { s.classList.remove('show'); s.textContent = ''; }, 2200); }
    }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, fallback); } else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} document.body.removeChild(ta);
    }
  }

  /* ---------- media ---------- */
  function renderGallery() {
    var g = clear($('gallery'));
    [['gali', L(phaseById('P1').title)], ['hall', L(phaseById('P2').title)], ['sehan', L(data.campaign.completedWork[6].title)], ['minar', L(data.campaign.completedWork[0].title)], ['chhat', L(data.campaign.completedWork[1].title)], ['wazu', L(data.campaign.completedWork[5].title)]].forEach(function (x) {
      var f = el('figure'); f.appendChild(pic(x[0], x[1])); f.appendChild(el('figcaption', null, x[1])); g.appendChild(f);
    });
  }

  /* ---------- ledgers ---------- */
  function table(cols, rows) {
    var w = el('div', 'table-wrap'), tb = el('table'), th = el('thead'), tr = el('tr');
    cols.forEach(function (c) { var h = el('th', null, t(c)); h.scope = 'col'; tr.appendChild(h); });
    th.appendChild(tr); tb.appendChild(th);
    var body = el('tbody');
    rows.forEach(function (r) {
      var row = el('tr');
      r.forEach(function (cell) {
        var td = el('td', cell && cell.cls);
        if (cell && cell.node) td.appendChild(cell.node); else td.textContent = cell && cell.text !== undefined ? cell.text : (cell || '');
        row.appendChild(td);
      });
      body.appendChild(row);
    });
    tb.appendChild(body); w.appendChild(tb); return w;
  }
  function fillSelect(sel, opts) {
    var v = sel.value; clear(sel);
    var a = el('option', null, t('ver.filterAll')); a.value = ''; sel.appendChild(a);
    opts.forEach(function (o) { var e = el('option', null, o[1]); e.value = o[0]; sel.appendChild(e); });
    sel.value = v;
  }
  function renderDonations() {
    fillSelect($('fPhase'), data.phases.phases.map(function (p) { return [p.id, L(p.title)]; }));
    fillSelect($('fPurpose'), [['general', t('sp.general')]].concat(data.materials.items.map(function (i) { return [i.id, L(i.title)]; })));
    var fp = $('fPhase').value, fu = $('fPurpose').value, ff = $('fFrom').value, ft = $('fTo').value;
    var list = R.confirmedDonations.filter(function (d) {
      var ph = d.phase || (itemById(d.purpose) ? itemById(d.purpose).phase : '');
      if (fp && ph !== fp) return false;
      if (fu && (d.purpose || 'general') !== fu) return false;
      if (ff && d.date < ff) return false;
      if (ft && d.date > ft) return false;
      return true;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var box = clear($('donTable'));
    if (!R.confirmedDonations.length) { box.appendChild(el('p', 'empty', t('ver.noDon'))); $('donMore').hidden = true; return; }
    if (!list.length) { box.appendChild(el('p', 'empty', '0')); $('donMore').hidden = true; return; }
    var rows = list.slice(0, state.donShown).map(function (d) {
      var it = d.type === 'in_kind' ? itemById(d.item) : null;
      var amount = d.type === 'money' ? pkr(d.amountPKR) : num(d.qty) + ' ' + (it ? L(it.unit) || L(it.title) : d.item);
      return [d.ref, fmtDate(d.date), d.name || t('anon'), d.country || '', t('type.' + d.type), { text: amount, cls: 'num' }, purposeName(d.purpose || (d.type === 'in_kind' ? d.item : 'general'))];
    });
    box.appendChild(table(['col.ref', 'col.date', 'col.name', 'col.country', 'col.type', 'col.amount', 'col.purpose'], rows));
    $('donMore').hidden = list.length <= state.donShown;
  }
  function docButton(e) {
    if (!e.doc || !DOC_RE.test(e.doc)) return { text: t('noDoc') };
    var b = el('button', 'btn btn-ghost btn-sm', t('viewDoc')); b.type = 'button';
    b.addEventListener('click', function () { openDoc(e); });
    return { node: b };
  }
  function expRows(list) {
    return list.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (e) {
      var it = itemById(e.item);
      return [e.ref, fmtDate(e.date), it ? L(it.title) : (e.item || ''), { text: e.qty ? num(e.qty) : '', cls: 'num' }, { text: e.unitCostPKR ? pkr(e.unitCostPKR) : '', cls: 'num' }, { text: pkr(e.totalPKR), cls: 'num' }, phaseName(e.phase), docButton(e)];
    });
  }
  function renderExpenses() {
    var cols = ['col.ref', 'col.date', 'col.item', 'col.qty', 'col.unit', 'col.total', 'col.phase', 'col.doc'];
    var a = clear($('expTable')), q = clear($('quoteTable'));
    a.appendChild(R.expenses.length ? table(cols, expRows(R.expenses)) : el('p', 'empty', t('ver.noExp')));
    q.appendChild(R.quotations.length ? table(cols, expRows(R.quotations)) : el('p', 'empty', t('ver.noQuote')));
  }
  function openDoc(e) {
    var m = $('docModal'), body = clear($('docBody'));
    $('docTitle').textContent = (e.docType ? t('doc.' + e.docType) : t('col.doc')) + ' · ' + e.ref;
    if (/\.pdf$/i.test(e.doc)) {
      var f = document.createElement('iframe'); f.src = e.doc; f.title = e.ref; body.appendChild(f);
      var a = el('a', null, e.doc); a.href = e.doc; a.target = '_blank'; a.rel = 'noopener'; body.appendChild(a);
    } else { var im = document.createElement('img'); im.src = e.doc; im.alt = e.ref; body.appendChild(im); }
    if (m.showModal) m.showModal(); else window.open(e.doc, '_blank', 'noopener');
  }

  /* ---------- updates ---------- */
  function renderUpdates() {
    var box = clear($('updateList'));
    var dated = data.updates.updates.filter(function (u) { return u.date; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var undated = data.updates.updates.filter(function (u) { return !u.date; });
    dated.concat(undated).forEach(function (u) {
      var li = el('li', 'card update');
      var tm = el('time', null, fmtDate(u.date)); if (u.date) tm.dateTime = u.date; li.appendChild(tm);
      var d = el('div');
      d.appendChild(el('div', 'cat', t('cat.' + u.category)));
      d.appendChild(el('h3', null, L(u.title)));
      d.appendChild(el('p', null, L(u.body)));
      if (u.photos && u.photos.length) { var ph = el('div', 'ph'); u.photos.forEach(function (p) { ph.appendChild(pic(p, '')); }); d.appendChild(ph); }
      li.appendChild(d); box.appendChild(li);
    });
  }

  /* ---------- share ---------- */
  function shareUrl(src) {
    return SITE + '?lang=' + lang + '&utm_source=' + src + '&utm_medium=share&utm_campaign=masjid_dadu';
  }
  function renderShare() {
    $('shareWa').href = 'https://wa.me/?text=' + encodeURIComponent(t('share.text') + ' ' + shareUrl('whatsapp'));
    $('shareNative').hidden = !navigator.share;
  }

  /* ---------- errors ---------- */
  function showLoadError() {
    var b = $('loadError');
    b.textContent = t('err.load');
    b.hidden = false;
  }

  function renderAll() {
    renderCement(); renderDash(); renderPhases(); renderItems(); renderAmounts(); setPurpose(state.purpose);
    renderGallery(); renderDonations(); renderExpenses(); renderUpdates();
  }

  /* ---------- start ---------- */
  function wire() {
    $('langSel').addEventListener('change', function () { lang = this.value; applyLang(); });
    document.addEventListener('click', function (e) {
      var c = e.target.closest('[data-copy]'); if (c) { copyText(c.getAttribute('data-copy'), c); return; }
      var p = e.target.closest('[data-purpose]'); if (p) setPurpose(p.getAttribute('data-purpose'));
    });
    $('purposeClear').addEventListener('click', function () { setPurpose('general'); });
    $('customAmt').addEventListener('input', function () {
      var v = Math.floor(Number(this.value));
      state.amount = v > 0 ? v : null; renderAmounts(); updateWa();
    });
    ['fPhase', 'fPurpose', 'fFrom', 'fTo'].forEach(function (id) { $(id).addEventListener('change', function () { state.donShown = PAGE; renderDonations(); }); });
    $('donMore').addEventListener('click', function () { state.donShown += PAGE; renderDonations(); });
    $('docClose').addEventListener('click', function () { $('docModal').close(); });
    $('docModal').addEventListener('click', function (e) { if (e.target === this) this.close(); });
    $('shareCopy').addEventListener('click', function () { copyText(shareUrl('copy'), this); });
    $('shareNative').addEventListener('click', function () {
      navigator.share({ title: t('meta.title'), text: t('share.text'), url: shareUrl('native') }).catch(function () {});
    });
    initTabs();
  }

  function load() {
    return Promise.all(FILES.map(function (f) {
      return fetch('data/' + f + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
    })).then(function (arr) {
      var d = {}; FILES.forEach(function (f, i) { d[f] = arr[i]; }); return d;
    });
  }

  wire();
  applyLang();
  renderAmounts(); setPurpose('general');
  load().then(function (d) {
    data = d;
    var v = Calc.validate(d);
    v.errors.forEach(function (m) { console.error('[data] ' + m); });
    v.warnings.forEach(function (m) { console.warn('[data] ' + m); });
    R = Calc.compute(d);
    renderAll();
  }).catch(function (err) { console.error(err); showLoadError(); });
})();
