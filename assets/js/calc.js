/* Masjid Dadu: shared money maths and data checks.
   Used by the public site (index.html) and by the offline Campaign Manager.
   Every total on the site comes from here, from the data/*.json records. */
(function (root) {
  'use strict';

  var PHASE_STATUS = ['upcoming', 'fundraising', 'funded', 'purchased', 'in_progress', 'completed'];
  var DONATION_TYPES = ['money', 'in_kind'];
  var DONATION_STATUS = ['confirmed', 'pending'];
  var EXPENSE_KINDS = ['expense', 'quotation'];
  var DOC_TYPES = ['invoice', 'receipt', 'quotation'];
  var LOG_TYPES = ['purchased', 'delivered'];
  var UPDATE_CATS = ['launched', 'milestone', 'sponsored', 'purchased', 'delivered', 'started', 'in_progress', 'completed', 'stopped', 'next'];
  var PRIVATE_KEYS = ['phone', 'txnId', 'transactionId', 'account', 'accountNo', 'iban', 'cnic', 'address', 'screenshot', 'private', 'email'];

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isDate(v, allowMonth) {
    if (typeof v !== 'string') return false;
    var m = allowMonth ? /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v) : /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = m[3] ? +m[3] : 1;
    if (mo < 1 || mo > 12 || d < 1) return false;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }
  function sum(list, f) { var s = 0; for (var i = 0; i < list.length; i++) s += f(list[i]); return s; }
  function round2(n) { return Math.round(n * 100) / 100; }

  /* Only records that pass their own checks are used in totals. */
  function validDonation(d) {
    if (!d || DONATION_STATUS.indexOf(d.status) < 0 || DONATION_TYPES.indexOf(d.type) < 0) return false;
    if (!isDate(d.date)) return false;
    if (d.type === 'money') return isNum(d.amountPKR) && d.amountPKR > 0;
    return typeof d.item === 'string' && isNum(d.qty) && d.qty > 0;
  }
  function validExpense(e) {
    return !!e && EXPENSE_KINDS.indexOf(e.kind) >= 0 && isDate(e.date) && isNum(e.totalPKR) && e.totalPKR >= 0;
  }

  function compute(data) {
    var c = data.campaign || {}, phases = (data.phases && data.phases.phases) || [];
    var items = (data.materials && data.materials.items) || [];
    var dons = ((data.donations && data.donations.donations) || []).filter(validDonation);
    var exps = ((data.expenses && data.expenses.expenses) || []).filter(validExpense);
    var confirmed = dons.filter(function (d) { return d.status === 'confirmed'; });
    var money = confirmed.filter(function (d) { return d.type === 'money'; });
    var inKind = confirmed.filter(function (d) { return d.type === 'in_kind'; });
    var spent = exps.filter(function (e) { return e.kind === 'expense'; });
    var quotes = exps.filter(function (e) { return e.kind === 'quotation'; });

    var received = sum(money, function (d) { return d.amountPKR; });
    var expenditure = sum(spent, function (e) { return e.totalPKR; });
    var opening = isNum(c.openingBalancePKR) ? c.openingBalancePKR : 0;
    var balance = opening + received - expenditure;

    var current = null;
    for (var i = 0; i < phases.length; i++) if (phases[i].id === c.currentPhase) current = phases[i];

    function phaseFunding(pid) {
      // Money counts for a phase when the donation names that phase, or names an item that belongs to it.
      return sum(money.filter(function (d) {
        if (d.phase === pid) return true;
        for (var k = 0; k < items.length; k++) if (items[k].id === d.purpose && items[k].phase === pid && !d.phase) return true;
        return false;
      }), function (d) { return d.amountPKR; });
    }

    var phaseStats = phases.map(function (p) {
      var got = phaseFunding(p.id);
      var spentP = sum(spent.filter(function (e) { return e.phase === p.id; }), function (e) { return e.totalPKR; });
      var target = isNum(p.targetPKR) && p.targetPKR > 0 ? p.targetPKR : null;
      return {
        id: p.id, status: p.status, target: target, received: got, spent: spentP,
        remaining: target === null ? null : Math.max(0, target - got),
        pct: target === null ? null : round2(got / target * 100)
      };
    });

    var itemStats = items.map(function (it) {
      var gifts = sum(inKind.filter(function (d) { return d.item === it.id; }), function (d) { return d.qty; });
      var moneyFor = sum(money.filter(function (d) { return d.purpose === it.id; }), function (d) { return d.amountPKR; });
      var cost = isNum(it.unitCostPKR) && it.unitCostPKR > 0 ? it.unitCostPKR : null;
      var fundedByMoney = cost ? moneyFor / cost : null;            // may be a fraction: part of a bag
      var log = it.log || [];
      var purchased = sum(log.filter(function (l) { return l.type === 'purchased'; }), function (l) { return l.qty || 0; });
      var delivered = sum(log.filter(function (l) { return l.type === 'delivered'; }), function (l) { return l.qty || 0; });
      var req = isNum(it.requiredQty) && it.requiredQty > 0 ? it.requiredQty : null;
      var covered = gifts + (fundedByMoney || 0);
      return {
        id: it.id, phase: it.phase, required: req, unitCost: cost,
        moneyPKR: moneyFor, inKindQty: gifts, fundedByMoneyQty: fundedByMoney === null ? null : round2(fundedByMoney),
        coveredQty: round2(covered), purchased: purchased, delivered: delivered,
        remainingQty: req === null ? null : round2(Math.max(0, req - Math.max(covered, purchased))),
        pct: req === null ? null : Math.min(100, round2(Math.max(covered, purchased) / req * 100)),
        totalCost: req !== null && cost ? req * cost : null,
        complete: req !== null && Math.max(covered, purchased) >= req
      };
    });

    return {
      received: received, expenditure: expenditure, opening: isNum(c.openingBalancePKR) ? c.openingBalancePKR : null,
      balance: balance, donationsCount: money.length, inKindCount: inKind.length,
      quotations: quotes, expenses: spent, confirmedDonations: confirmed,
      currentPhase: current, phases: phaseStats, items: itemStats,
      phaseOf: function (id) { for (var j = 0; j < phaseStats.length; j++) if (phaseStats[j].id === id) return phaseStats[j]; return null; },
      itemOf: function (id) { for (var j = 0; j < itemStats.length; j++) if (itemStats[j].id === id) return itemStats[j]; return null; }
    };
  }

  /* Returns {errors:[], warnings:[]} in plain English, for the Campaign Manager and the console. */
  function validate(data) {
    var E = [], W = [];
    var c = data.campaign || {}, phases = (data.phases && data.phases.phases) || [];
    var items = (data.materials && data.materials.items) || [];
    var dons = (data.donations && data.donations.donations) || [];
    var exps = (data.expenses && data.expenses.expenses) || [];
    var ups = (data.updates && data.updates.updates) || [];
    var phaseIds = phases.map(function (p) { return p.id; });
    var itemIds = items.map(function (i) { return i.id; });

    if (!isDate(c.lastUpdated)) E.push('campaign.json: lastUpdated must be a date like 2026-12-03.');
    if (phaseIds.indexOf(c.currentPhase) < 0) E.push('campaign.json: currentPhase "' + c.currentPhase + '" is not in phases.json.');
    if (c.openingBalancePKR !== null && c.openingBalancePKR !== undefined && !(isNum(c.openingBalancePKR) && c.openingBalancePKR >= 0)) E.push('campaign.json: openingBalancePKR must be a number of 0 or more, or null.');

    var seenP = {};
    phases.forEach(function (p, i) {
      var at = 'phases.json #' + (i + 1) + ' (' + (p.id || '?') + '): ';
      if (!p.id) E.push(at + 'missing id.');
      if (seenP[p.id]) E.push(at + 'duplicate id.'); seenP[p.id] = 1;
      if (PHASE_STATUS.indexOf(p.status) < 0) E.push(at + 'status must be one of ' + PHASE_STATUS.join(', ') + '.');
      if (p.targetPKR !== null && !(isNum(p.targetPKR) && p.targetPKR > 0)) E.push(at + 'targetPKR must be a positive number or null.');
      if (p.completionPct !== null && !(isNum(p.completionPct) && p.completionPct >= 0 && p.completionPct <= 100)) E.push(at + 'completionPct must be 0-100 or null.');
      if (p.status === 'completed' && !isDate(p.completedOn || '', true)) W.push(at + 'completed but completedOn has no date.');
      if (!p.title || !p.title.en) E.push(at + 'missing English title.');
    });
    var fr = phases.filter(function (p) { return p.status === 'fundraising'; });
    if (fr.length > 1) W.push('More than one phase is "fundraising": ' + fr.map(function (p) { return p.id; }).join(', ') + '.');

    items.forEach(function (it, i) {
      var at = 'materials.json #' + (i + 1) + ' (' + (it.id || '?') + '): ';
      if (phaseIds.indexOf(it.phase) < 0) E.push(at + 'phase "' + it.phase + '" is not in phases.json.');
      if (it.requiredQty !== null && !(isNum(it.requiredQty) && it.requiredQty > 0)) E.push(at + 'requiredQty must be a positive number or null.');
      if (it.unitCostPKR !== null && !(isNum(it.unitCostPKR) && it.unitCostPKR > 0)) E.push(at + 'unitCostPKR must be a positive number or null.');
      var pur = 0, del = 0;
      (it.log || []).forEach(function (l, k) {
        var lat = at + 'log #' + (k + 1) + ': ';
        if (LOG_TYPES.indexOf(l.type) < 0) E.push(lat + 'type must be purchased or delivered.');
        if (!isDate(l.date)) E.push(lat + 'bad date.');
        if (!(isNum(l.qty) && l.qty > 0)) E.push(lat + 'qty must be more than 0.');
        if (l.type === 'purchased') pur += l.qty || 0; else if (l.type === 'delivered') del += l.qty || 0;
      });
      if (del > pur) E.push(at + 'more delivered (' + del + ') than purchased (' + pur + ').');
      if (isNum(it.requiredQty) && pur > it.requiredQty) W.push(at + 'purchased (' + pur + ') is more than required (' + it.requiredQty + ').');
    });

    var seenD = {};
    dons.forEach(function (d, i) {
      var at = 'donations.json #' + (i + 1) + ' (' + (d.ref || 'no ref') + '): ';
      if (!d.ref) E.push(at + 'missing ref.');
      else if (seenD[d.ref]) E.push(at + 'duplicate ref.'); seenD[d.ref] = 1;
      if (!isDate(d.date)) E.push(at + 'bad or missing date (use YYYY-MM-DD).');
      if (DONATION_STATUS.indexOf(d.status) < 0) E.push(at + 'status must be confirmed or pending.');
      if (DONATION_TYPES.indexOf(d.type) < 0) E.push(at + 'type must be money or in_kind.');
      if (d.type === 'money' && !(isNum(d.amountPKR) && d.amountPKR > 0)) E.push(at + 'amountPKR must be more than 0.');
      if (d.type === 'in_kind') {
        if (itemIds.indexOf(d.item) < 0) E.push(at + 'item "' + d.item + '" is not in materials.json.');
        if (!(isNum(d.qty) && d.qty > 0)) E.push(at + 'qty must be more than 0.');
        if (d.amountPKR) W.push(at + 'in-kind gift also has amountPKR; it is ignored so the money total is not double counted.');
      }
      if (d.phase && phaseIds.indexOf(d.phase) < 0) E.push(at + 'phase "' + d.phase + '" is not in phases.json.');
      if (d.purpose && d.purpose !== 'general' && itemIds.indexOf(d.purpose) < 0) E.push(at + 'purpose "' + d.purpose + '" is not an item id or "general".');
      if (d.date && isDate(d.date) && d.date > todayISO()) E.push(at + 'date is in the future.');
      PRIVATE_KEYS.forEach(function (k) { if (d[k] !== undefined) E.push(at + 'has private field "' + k + '". Remove it before publishing.'); });
    });

    var seenE = {};
    exps.forEach(function (e, i) {
      var at = 'expenses.json #' + (i + 1) + ' (' + (e.ref || 'no ref') + '): ';
      if (!e.ref) E.push(at + 'missing ref.');
      else if (seenE[e.ref]) E.push(at + 'duplicate ref.'); seenE[e.ref] = 1;
      if (!isDate(e.date)) E.push(at + 'bad or missing date.');
      if (EXPENSE_KINDS.indexOf(e.kind) < 0) E.push(at + 'kind must be expense or quotation.');
      if (e.docType && DOC_TYPES.indexOf(e.docType) < 0) E.push(at + 'docType must be invoice, receipt or quotation.');
      if (e.kind === 'expense' && e.docType === 'quotation') E.push(at + 'a quotation cannot be an expense.');
      if (!(isNum(e.totalPKR) && e.totalPKR >= 0)) E.push(at + 'totalPKR must be 0 or more.');
      if (isNum(e.qty) && isNum(e.unitCostPKR) && isNum(e.totalPKR) && Math.abs(e.qty * e.unitCostPKR - e.totalPKR) > 1) E.push(at + 'qty x unitCostPKR (' + (e.qty * e.unitCostPKR) + ') does not match totalPKR (' + e.totalPKR + ').');
      if (e.phase && phaseIds.indexOf(e.phase) < 0) E.push(at + 'phase "' + e.phase + '" is not in phases.json.');
      if (e.kind === 'expense' && !e.doc) W.push(at + 'no receipt file attached yet.');
      if (e.doc && !/^receipts\/[\w.\-]+\.(jpe?g|png|webp|pdf)$/i.test(e.doc)) E.push(at + 'doc must be a file under receipts/ (jpg, png, webp or pdf).');
    });

    ups.forEach(function (u, i) {
      var at = 'updates.json #' + (i + 1) + ': ';
      if (u.date !== null && !isDate(u.date, true)) E.push(at + 'date must be YYYY-MM-DD, YYYY-MM or null.');
      if (UPDATE_CATS.indexOf(u.category) < 0) E.push(at + 'category must be one of ' + UPDATE_CATS.join(', ') + '.');
      if (u.phase && phaseIds.indexOf(u.phase) < 0) E.push(at + 'phase "' + u.phase + '" is not in phases.json.');
      if (!u.title || !u.title.en) E.push(at + 'missing English title.');
    });

    if (dons.length || exps.length) {
      var r = compute(data);
      if (r.balance < 0) W.push('Spending (' + r.expenditure + ') is more than money received plus opening balance. Check the records.');
    }
    return { errors: E, warnings: W };
  }

  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* Strip anything private before a file goes into the public repo. */
  function sanitizeDonations(list) {
    return list.map(function (d) {
      var o = {};
      ['ref', 'date', 'type', 'amountPKR', 'item', 'qty', 'name', 'country', 'purpose', 'phase', 'status'].forEach(function (k) { if (d[k] !== undefined && d[k] !== null && d[k] !== '') o[k] = d[k]; });
      if (!d.showName) o.name = 'Anonymous';
      if (!d.showCountry) delete o.country;
      return o;
    });
  }

  root.MasjidCalc = {
    compute: compute, validate: validate, sanitizeDonations: sanitizeDonations, isDate: isDate,
    PHASE_STATUS: PHASE_STATUS, UPDATE_CATS: UPDATE_CATS
  };
})(typeof window !== 'undefined' ? window : globalThis);
