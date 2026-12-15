/* =====================================================================
   13_engine.js — BỘ TÍNH OISHI BẰNG JAVASCRIPT (bản sao logic Power Query v3)
   Vào: danh mục (dm*), bảng nhập (nh*), Log (nhap.json), riêng tư (nhap_rieng.json)
   Ra : các bảng giống hệt Excel: gop*, tinhSelector, tinhSupport, tinhBannerCard,
        tinhBanner, tinhCup, tinhPayout, tinhDay, tinhMonth, tinhCheck, rpUpcoming, rpCups
   Ngày = số seri Excel (1 = 1900-01-01), giống giá trị đọc từ file xlsx.
   Excel vẫn chạy Power Query để ĐỐI CHIẾU: tests so hai bên phải lệch 0.
   ===================================================================== */
var OE = (function () {
  'use strict';
  /* ---------- tiện ích ---------- */
  var DAY = 864e5;
  function blank(v) { return v === null || v === undefined || v === ''; }
  function z(v) { return blank(v) ? 0 : +v; }
  function nv(v) { return blank(v) ? null : v; }
  function toDate(s) { return new Date((s - 25569) * DAY); } // seri → Date UTC
  function serial(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / DAY) + 25569; }
  function fromISO(t) { var p = String(t).slice(0, 10).split('-'); return serial(+p[0], +p[1], +p[2]); }
  function toISO(s) { return toDate(s).toISOString().slice(0, 10); }
  function ymd(s) { var d = toDate(s); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() }; }
  function dnum(v) { // giá trị ngày từ Excel (seri) hoặc chuỗi ISO → seri nguyên
    if (blank(v)) return null;
    if (typeof v === 'number') return Math.floor(v);
    if (/^\d{4}-\d\d-\d\d/.test(String(v))) return fromISO(v);
    var n = +v; return isNaN(n) ? null : Math.floor(n);
  }
  function addMonths(s, k) { var a = ymd(s); var t = new Date(Date.UTC(a.y, a.m - 1 + k, 1)); var last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return serial(t.getUTCFullYear(), t.getUTCMonth() + 1, Math.min(a.d, last)); }
  function eom(s) { var a = ymd(s); return serial(a.y, a.m + 1, 1) - 1; }
  function txt(v) { return blank(v) ? null : String(v); }
  function sum(a) { var s = 0, n = 0; a.forEach(function (x) { if (!blank(x)) { s += +x; n++; } }); return n ? s : null; }
  function sortBy(arr, keys) { // keys: [[field, 1|-1]], ổn định như Table.Sort
    return arr.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      for (var k = 0; k < keys.length; k++) {
        var f = keys[k][0], o = keys[k][1], x = a[0][f], y = b[0][f];
        if (x === y) continue;
        if (blank(x)) return -1 * o; if (blank(y)) return 1 * o; // null đứng đầu khi tăng dần (như M)
        return (x < y ? -1 : 1) * o;
      }
      return a[1] - b[1];
    }).map(function (p) { return p[0]; });
  }
  function distinctBy(arr, f) { var seen = {}; return arr.filter(function (r) { var k = String(r[f]); if (seen[k]) return false; seen[k] = 1; return true; }); }
  function index(arr, f) { var m = {}; arr.forEach(function (r) { var k = r[f]; if (!blank(k) && !(k in m)) m[k] = r; }); return m; }
  function group(arr, f) { var m = {}; arr.forEach(function (r) { var k = r[f]; (m[k] = m[k] || []).push(r); }); return m; }

  /* ---------- cfg: Hằng số + Cài đặt ---------- */
  function cfg(nhConstant, nhSetting, today) {
    function rec(t) { var o = {}; (t || []).forEach(function (r) { if (!blank(r.Name)) o[String(r.Name)] = r.Value; }); return o; }
    var C = rec(nhConstant), S = rec(nhSetting);
    function G(r, f, d) { var v = r[f]; return blank(v) ? d : v; }
    function N(r, f, d) { return +G(r, f, d); }
    function Y(r, f, d) { return String(G(r, f, d)).toLowerCase() === 'yes'; }
    return {
      CaratsPerPull: N(C, 'CaratsPerPull', 150), DailyLogin: N(C, 'DailyLogin', 75), MondayBonus: N(C, 'MondayBonus', 0),
      MonthlyGift: N(C, 'MonthlyGift', 0), MiscMonthly: N(C, 'MiscMonthly', 0),
      TrainingPassStart: dnum(G(C, 'TrainingPassStart', null)), TrainingPassDay: N(C, 'TrainingPassDay', 1),
      TrainingPassCarats: N(C, 'TrainingPassCarats', 0), TrainingPassTickets: N(C, 'TrainingPassTickets', 0),
      HolidayGift: N(C, 'HolidayGift', 0), CycleGift: N(C, 'CycleGift', 0), CycleDays: N(C, 'CycleDays', 50), PityPulls: N(C, 'PityPulls', 200),
      RankMode: String(G(S, 'RankMode', 'Fixed')), CMRank: String(G(S, 'CMRank', '')), LoHRank: String(G(S, 'LoHRank', '')),
      ClubRank: String(G(S, 'ClubRank', '')), TeamTrialsClass: String(G(S, 'TeamTrialsClass', '')),
      PayDay: String(G(S, 'PayDay', 'First day')), UmaPity: N(S, 'UmaPity', 1), SupportPity: N(S, 'SupportPity', 2),
      IncludeMisc: Y(S, 'IncludeMisc', 'No'), ShopUmaTickets: N(S, 'ShopUmaTickets', 0), ShopSupportTickets: N(S, 'ShopSupportTickets', 0),
      MonthlyAdjust: N(S, 'MonthlyAdjust', 0), CycleStart: dnum(G(S, 'CycleStart', null)), IncludeTrainingPass: Y(S, 'IncludeTrainingPass', 'No'),
      DiscountedPaidPulls: Y(S, 'DiscountedPaidPulls', 'No'), FullPricePaidPulls: Y(S, 'FullPricePaidPulls', 'No'), DailyPaidCost: N(C, 'DailyPaidCost', 50),
      UmaRate: N(S, 'UmaRate', 0.0075), SupportRate: N(S, 'SupportRate', 0.0075), LedgerDays: N(S, 'LedgerDays', 549),
      Today: today,
    };
  }

  /* ---------- gop*: bảng nhập + Log (Log thắng) ---------- */
  function mergeKeyed(N, W, key) { // giữ thứ tự: khoá Excel trước, khoá chỉ có ở Log sau
    var nIx = index(N, key), wIx = index(W, key), keys = [];
    N.concat(W).forEach(function (r) { var k = String(r[key]); if (keys.indexOf(k) < 0) keys.push(k); });
    return keys.map(function (k) { return { k: k, n: nIx[k] || null, w: wIx[k] || null }; });
  }
  function gopPull(nhPull, log) {
    var N = distinctBy((nhPull || []).filter(function (r) { return !blank(r['Banner Key']); }).map(function (r) { return Object.assign({}, r, { 'Banner Key': String(r['Banner Key']) }); }), 'Banner Key');
    var planOf = function (p) { return p === 'Pull' ? 'Pull' : p === 'Không' || p === 'Skip' ? 'Skip' : null; };
    var W = distinctBy(((log && log.pull) || []).map(function (x) { return { 'Banner Key': String(x.id) + '-' + String(x.loai), wPlan: planOf(nv(x.p)), wActual: nv(x.n), wPaid: x.pp === undefined ? null : nv(x.pp), wPity: x.po === undefined ? null : nv(x.po) }; }), 'Banner Key');
    return mergeKeyed(N, W, 'Banner Key').map(function (m) {
      var n = m.n || {}, w = m.w;
      return {
        'Banner Key': m.k,
        Plan: w && w.wPlan != null ? w.wPlan : nv(n.Plan),
        'Pity Override': w && w.wPity != null ? w.wPity : nv(n['Pity Override']),
        'Actual Pulls': w ? nv(w.wActual) : nv(n['Actual Pulls']),
        'Pay Date Override': dnum(n['Pay Date Override']), 'Pay Date 2': dnum(n['Pay Date 2']),
        'Day 2 Pulls Override': nv(n['Day 2 Pulls Override']),
        'Paid Carat Pulls': w && w.wPaid != null ? w.wPaid : nv(n['Paid Carat Pulls']),
        From: w ? 'Log' : 'Excel',
      };
    });
  }
  function gopSelector(nhSelector, log) {
    var N = distinctBy((nhSelector || []).filter(function (r) { return !blank(r['Selector ID']); }), 'Selector ID');
    var YN = function (v) { return v === 'Có' || v === 'Yes' ? 'Yes' : v === 'Không' || v === 'No' ? 'No' : null; };
    var W = distinctBy(((log && log.sel) || []).map(function (x) { return { 'Selector ID': String(x.k), wBuy: YN(nv(x.buy)), wCard: nv(x.card) }; }), 'Selector ID');
    return mergeKeyed(N, W, 'Selector ID').map(function (m) {
      var n = m.n || {}, w = m.w;
      return { 'Selector ID': m.k, Buy: w && w.wBuy != null ? w.wBuy : nv(n.Buy), 'Picked Card': w ? w.wCard : nv(n['Picked Card']), From: w ? 'Log' : 'Excel' };
    });
  }
  function gopCup(nhCup, log, priv) {
    var N = distinctBy((nhCup || []).filter(function (r) { return !blank(r['Cup Key']); }), 'Cup Key');
    var rk = function (v) { return v === 'Không tham gia' ? 'Not entered' : v; };
    var W = distinctBy(((log && log.pvp) || []).map(function (x) {
      return { 'Cup Key': String(x.k), wRank: rk(nv(x.rank)), wMe: nv(x.me), wOpp: nv(x.opp), wW: nv(x.w), wN: nv(x.n) };
    }), 'Cup Key');
    var NR = (priv && priv.notes && priv.notes.pvp) || {};
    return mergeKeyed(N, W, 'Cup Key').map(function (m) {
      var n = m.n || {}, w = m.w, nt = NR[m.k];
      return {
        'Cup Key': m.k, Rank: rk(w ? w.wRank : nv(n.Rank)),
        'My Uma': w ? w.wMe : nv(n['My Uma']), 'Rival Uma': w ? w.wOpp : nv(n['Rival Uma']),
        Scenario: nv(n.Scenario), Note: !blank(nt) ? nt : nv(n.Note), Link: nv(n.Link),
        Wins: w ? w.wW : nv(n.Wins), Races: w ? w.wN : nv(n.Races), From: w ? 'Log' : 'Excel',
      };
    });
  }
  function gopBalance(nhBalance, log, priv) {
    var N = (nhBalance || []).filter(function (r) { return !blank(r.Date); }).map(function (r) {
      return { Date: dnum(r.Date), Carats: nv(r.Carats), 'Uma Tickets': nv(r['Uma Tickets']), 'Support Tickets': nv(r['Support Tickets']),
        'Paid Carats': nv(r['Paid Carats']), Forecast: nv(r.Forecast), Note: nv(r.Note), Exclude: nv(r.Exclude), From: 'Excel' };
    });
    var WL = (log && log.sodu) || [];
    var del = WL.filter(function (x) { return x.del === 1; }).map(function (x) { return fromISO(x.d); });
    var W = WL.filter(function (x) { return x.del !== 1; }).map(function (x) {
      return { Date: fromISO(x.d), Carats: nv(x.c), 'Uma Tickets': nv(x.tu), 'Support Tickets': nv(x.ts), 'Paid Carats': nv(x.pc), Forecast: nv(x.fc), From: 'Log' };
    });
    var WD = W.map(function (r) { return r.Date; });
    var keep = N.filter(function (r) { return WD.indexOf(r.Date) < 0 && del.indexOf(r.Date) < 0; });
    var nIx = index(N, 'Date');
    var WJ = W.map(function (r) { var n = nIx[r.Date] || {}; return Object.assign({}, r, { Note: nv(n.Note), Exclude: nv(n.Exclude) }); });
    var NR = (priv && priv.notes && priv.notes.sodu) || {};
    var all = keep.concat(WJ).map(function (r) { var n = NR[toISO(r.Date)]; return Object.assign({}, r, { Note: !blank(n) ? n : r.Note }); });
    all = sortBy(all, [['Date', 1]]);
    return all.map(function (r, i) {
      var diff = r.Carats == null || r.Forecast == null ? null : r.Carats - r.Forecast;
      var days = i === 0 ? null : r.Date - all[i - 1].Date;
      return {
        Date: r.Date, Carats: r.Carats, 'Uma Tickets': r['Uma Tickets'], 'Support Tickets': r['Support Tickets'], 'Paid Carats': r['Paid Carats'],
        Forecast: r.Forecast, Note: r.Note, Exclude: r.Exclude, From: r.From, Diff: diff, Days: days,
        'Diff per 30 Days': days == null || days === 0 || diff == null ? null : (diff / days) * 30,
        'Error %': days == null || days === 0 || diff == null || r.Carats == null || r.Carats === 0 ? null : Math.abs(diff) / r.Carats,
      };
    });
  }
  function gopTeam(nhTeam, log, dmUma, dmCup, gCup) {
    var N = (nhTeam || []).filter(function (r) { return !blank(r['Cup Key']); });
    var WL = (log && log.team) || [];
    var keys = WL.map(function (t) { return String(t.k); });
    var W = [];
    WL.forEach(function (t) { (t.slots || []).forEach(function (s, i) { if (!blank(s[0])) W.push({ 'Cup Key': String(t.k), Slot: i + 1, Uma: s[0], Style: nv(s[1]), From: 'Log' }); }); });
    var keep = N.filter(function (r) { return keys.indexOf(String(r['Cup Key'])) < 0; }).map(function (r) {
      return { 'Cup Key': String(r['Cup Key']), Slot: nv(r.Slot), Uma: nv(r.Uma), Style: nv(r.Style), From: 'Excel' };
    });
    var names = dmUma.map(function (u) { return u['Display Name']; }), cups = dmCup.map(function (c) { return c['Cup Key']; });
    var me = index(gCup, 'Cup Key');
    var out = keep.concat(W).map(function (r) {
      var m = me[r['Cup Key']], my = m ? m['My Uma'] : null;
      return Object.assign({}, r, {
        'Cup Exists': cups.indexOf(r['Cup Key']) >= 0 ? 'Yes' : 'No',
        'Uma Valid': blank(r.Uma) ? null : names.indexOf(r.Uma) >= 0 ? 'Yes' : 'No',
        'Matches Log': r.Slot !== 1 ? null : blank(my) ? null : my === r.Uma ? 'Yes' : 'No',
      });
    });
    return sortBy(out, [['Cup Key', 1], ['Slot', 1]]);
  }
  function gopMilestone(nhMilestone, priv) {
    var N = (nhMilestone || []).filter(function (r) { return !blank(r.Title); });
    var ML = (priv && priv.moc) || [];
    var ids = ML.map(function (m) { return String(m.id); });
    var W = ML.filter(function (m) { return m.del !== 1; }).map(function (m) {
      return { Date: blank(m.d) ? null : fromISO(m.d), Type: nv(m.loai), Title: nv(m.title), Story: nv(m.story), 'Image ID': blank(m.img) ? null : +m.img,
        Featured: m.star === 1 ? 'Yes' : null, 'Milestone ID': String(m.id), From: 'Log' };
    });
    var keep = N.filter(function (r) { return blank(r['Milestone ID']) || ids.indexOf(String(r['Milestone ID'])) < 0; }).map(function (r) {
      return { Date: dnum(r.Date), Type: nv(r.Type), Title: nv(r.Title), Story: nv(r.Story), 'Image ID': blank(r['Image ID']) ? null : +r['Image ID'],
        Featured: nv(r.Featured), 'Milestone ID': txt(r['Milestone ID']), From: 'Excel' };
    });
    return keep.concat(W);
  }

  /* ---------- tinh* ---------- */
  function tinhSelector(S, dmSelector, gSel, dmUma, dmSupport) {
    var g = index(gSel, 'Selector ID');
    var findU = index(dmUma, 'Display Name'), findS = index(dmSupport, 'Display Name');
    function pool(t, cut) {
      return t === 'Uma'
        ? dmUma.filter(function (u) { return u.Stars === 3 && u['JP Release'] != null && u['JP Release'] <= cut; })
        : dmSupport.filter(function (s) { return s.Source === 'Gacha' && s['JP Release'] != null && s['JP Release'] <= cut; });
    }
    return dmSelector.map(function (r) {
      var x = g[String(r['Selector ID'])] || {}, gb = nv(x.Buy);
      var o = Object.assign({}, r, { 'Picked Card': nv(x['Picked Card']), From: nv(x.From) });
      o.Buy = !blank(gb) ? gb : r.Kind === 'Free SSR Selector' ? 'Yes' : 'No';
      var pc = o['Picked Card'];
      o['Card ID'] = blank(pc) ? null : r['Card Type'] === 'Uma' ? (findU[pc] ? String(findU[pc]['Uma ID']) : 'Not found') : (findS[pc] ? String(findS[pc]['Card ID']) : 'Not found');
      var cut = r['JP Cutoff'];
      if (cut == null) { o['Pool Size'] = null; o['Missing in Pool'] = null; }
      else {
        var p = pool(r['Card Type'], cut);
        o['Pool Size'] = p.length;
        o['Missing in Pool'] = r['Card Type'] === 'Uma'
          ? p.filter(function (u) { return u.Owned !== 'Yes'; }).length
          : p.filter(function (s) { return s.Owned !== 'Yes' || (s.LB != null && s.LB < 4); }).length;
      }
      o.Status = r.End == null ? null : r.End < S.Today ? 'Done' : r.Open <= S.Today ? 'Open' : 'Upcoming';
      return o;
    });
  }
  function tinhSupport(dmSupport, tSel) {
    var ids = tSel.filter(function (r) { return r.Buy === 'Yes' && r['Card Type'] === 'Support' && r.Kind !== 'Select Step-Up' && !blank(r['Card ID']) && r['Card ID'] !== 'Not found'; })
      .map(function (r) { return +r['Card ID']; });
    return dmSupport.map(function (r) {
      var fs = ids.filter(function (i) { return i === r['Card ID']; }).length;
      var lb = r.Owned !== 'Yes' && fs === 0 ? null : Math.min(4, r.Owned === 'Yes' ? z(r.LB) + fs : fs - 1);
      return Object.assign({}, r, { 'From Selector': fs, 'Expected LB': lb });
    });
  }
  function tinhBannerCard(dmBannerCard, dmUma, tSup, gPull) {
    var byCard = {};
    dmBannerCard.forEach(function (r) { if (r['Card ID'] != null) { var k = r['Card Type'] + '|' + r['Card ID']; (byCard[k] = byCard[k] || []).push(r.Start); } });
    var own = {}; dmUma.forEach(function (u) { if (u.Owned === 'Yes') own[u['Uma ID']] = 1; });
    var lb = index(tSup, 'Card ID');
    var pull = {}; gPull.forEach(function (p) { if (p.Plan === 'Pull') pull[p['Banner Key']] = 1; });
    return dmBannerCard.map(function (r) {
      var ap = null;
      if (r['Card ID'] != null) { var st = byCard[r['Card Type'] + '|' + r['Card ID']]; ap = st.filter(function (x) { return x < r.Start; }).length + 1; }
      var own2 = null;
      if (r['Card ID'] != null) {
        if (r['Card Type'] === 'Uma') own2 = own[r['Card ID']] ? 'Owned' : 'Not owned';
        else { var l = lb[r['Card ID']] ? lb[r['Card ID']]['Expected LB'] : null; own2 = l == null ? 'Not owned' : l >= 4 ? 'MLB' : 'LB ' + l; }
      }
      return Object.assign({}, r, { Appearance: ap, 'New or Rerun': ap == null ? null : ap === 1 ? 'New' : 'Rerun ' + (ap - 1), Ownership: own2, 'Planned Pull': pull[r['Banner Key']] ? 'Pull' : null });
    });
  }
  function cdf(k, n, p) {
    if (k < 0) return 0;
    var t = Math.pow(1 - p, n), s = 0;
    for (var i = 0; i <= k; i++) { s += t; t = t * (n - i) / (i + 1) * p / (1 - p); }
    return s;
  }
  function tinhBanner(S, dmBanner, gPull, tBC, dmCampaign, dmScenario) {
    var gp = index(gPull, 'Banner Key'), cnt = {};
    tBC.forEach(function (r) {
      var c = cnt[r['Banner Key']] = cnt[r['Banner Key']] || { cc: 0, nw: 0, no: 0, nm: 0 };
      c.cc++; if (r['New or Rerun'] === 'New') c.nw++; if (r.Ownership === 'Not owned') c.no++; if (r.Ownership !== 'MLB') c.nm++;
    });
    var camp = sortBy(dmCampaign, [['Start', 1]]), scen = sortBy(dmScenario, [['Start', 1]]);
    function lastBefore(t, d) { var x = null; t.forEach(function (c) { if (c.Start <= d) x = c; }); return x; }
    var rate = function (t) { return t === 'Uma' ? S.UmaRate : S.SupportRate; };
    var out = dmBanner.map(function (b) {
      var p = gp[b['Banner Key']] || {}, c = cnt[b['Banner Key']];
      var o = Object.assign({}, b);
      ['Plan', 'Pity Override', 'Actual Pulls', 'Pay Date Override', 'Pay Date 2', 'Day 2 Pulls Override', 'Paid Carat Pulls', 'From'].forEach(function (f) { o[f] = p[f] === undefined ? null : p[f]; });
      o['Card Count'] = c ? c.cc : 0; o['New Cards'] = c ? c.nw : 0; o['Not Owned'] = c ? c.no : 0;
      o['Not MLB'] = b['Card Type'] === 'Support' ? (c ? c.nm : 0) : null;
      o['New or Rerun'] = o['Card Count'] === 0 ? 'Choice banner' : o['New Cards'] > 0 ? 'New' : 'Rerun';
      o.Status = b.End < S.Today ? 'Done' : b.Start <= S.Today ? 'Live' : 'Upcoming';
      o.Pulls = o.Plan === 'Pull' ? (o['Pity Override'] != null ? o['Pity Override'] : b['Card Type'] === 'Uma' ? S.UmaPity : S.SupportPity) * S.PityPulls : 0;
      o['Paid Pulls'] = Math.max(0, (o['Actual Pulls'] != null ? o['Actual Pulls'] : o.Pulls) - z(b['Free Pulls']) - z(o['Paid Carat Pulls']));
      o['Saved Pulls'] = o['Actual Pulls'] != null && o.Pulls > 0 ? o.Pulls - o['Actual Pulls'] : null;
      o['Pay Date'] = o['Pay Date Override'] != null ? o['Pay Date Override'] : S.PayDay.toLowerCase() === 'last day' ? b.End : b.Start;
      o['Day 2 Pulls'] = o['Pay Date 2'] == null || o['Paid Pulls'] === 0 ? 0 : o['Day 2 Pulls Override'] != null ? Math.min(o['Day 2 Pulls Override'], o['Paid Pulls']) : Math.floor(o['Paid Pulls'] / 2);
      o['Day 1 Pulls'] = o['Paid Pulls'] - o['Day 2 Pulls'];
      var a = ymd(b.Start); o.Month = serial(a.y, a.m, 1);
      o['Days Left'] = o.Status === 'Done' ? null : b.End - S.Today;
      var cp = lastBefore(camp, b.Start); o.Campaign = cp == null ? null : b.Start <= cp.End ? cp.Campaign : null;
      var sc = lastBefore(scen, b.Start); o.Scenario = sc == null ? null : sc.Scenario;
      o['Sure Copies'] = o.Pulls === 0 ? null : Math.floor(o.Pulls / S.PityPulls);
      o['Chance 1+ Copy'] = o.Pulls === 0 ? null : 1 - Math.pow(1 - rate(b['Card Type']), o.Pulls);
      o['Chance MLB'] = b['Card Type'] !== 'Support' || o.Pulls === 0 ? null : o['Sure Copies'] >= 5 ? 1 : 1 - cdf(4 - o['Sure Copies'], o.Pulls, S.SupportRate);
      return o;
    });
    return sortBy(out, [['Start', 1], ['Banner ID', 1], ['Card Type', -1]]);
  }
  function tinhCup(S, dmCup, gCup) {
    var g = index(gCup, 'Cup Key');
    var out = dmCup.map(function (c) {
      var x = g[c['Cup Key']] || {};
      var o = Object.assign({}, c);
      ['Rank', 'My Uma', 'Rival Uma', 'Scenario', 'Note', 'Link', 'Wins', 'Races', 'From'].forEach(function (f) { o[f] = x[f] === undefined ? null : x[f]; });
      o['Win Rate'] = o.Races == null || o.Races === 0 || o.Wins == null ? null : o.Wins / o.Races;
      o.Status = c.End == null ? null : c.End < S.Today ? 'Done' : 'Upcoming';
      return o;
    });
    return sortBy(out, [['End', 1], ['Cup Type', 1], ['Cup No', 1]]);
  }
  function tinhPayout(S, dmPayout, tCup, dmRank, dmReward) {
    var cupR = index(tCup, 'Cup Key');
    function most(kind) {
      var n = {};
      tCup.forEach(function (c) { if (c['Cup Type'] === kind && !blank(c.Rank) && c.Rank !== 'Not entered') n[c.Rank] = (n[c.Rank] || 0) + 1; });
      var ord = {}; dmRank.forEach(function (r) { if (r.Kind === kind && !(r.Rank in ord)) ord[r.Rank] = r.Order; });
      var g = Object.keys(n).map(function (k) { return { Rank: k, n: n[k], Order: ord[k] == null ? null : ord[k] }; });
      g = sortBy(g, [['n', -1], ['Order', 1]]);
      return g.length ? g[0].Rank : null;
    }
    var useLog = S.RankMode.toLowerCase() === 'most frequent';
    var mCM = useLog ? most('CM') : null, mLoH = useLog ? most('LoH') : null;
    var defCM = mCM != null ? mCM : S.CMRank, defLoH = mLoH != null ? mLoH : S.LoHRank;
    var rw = group(dmReward, 'Kind');
    return dmPayout.map(function (p) {
      var c = cupR[p['Cup Key']], rank = c ? c.Rank : null;
      var used = !blank(rank) ? rank : p['Cup Type'] === 'CM' ? defCM : defLoH;
      var cand = (rw[p['Cup Type']] || []).filter(function (x) { return x.Rank === used && x['From Cup No'] <= p['Cup No']; });
      var f = cand.length ? Math.max.apply(null, cand.map(function (x) { return x['From Cup No']; })) : null;
      var pick = f == null ? null : cand.filter(function (x) { return x['From Cup No'] === f; });
      var hit = pick ? pick.filter(function (x) { return x['Payout No'] === p['Payout No']; }) : [];
      var tk = p['Gets Tickets'] !== 1 || !pick || !pick.length;
      return {
        'Cup Key': p['Cup Key'], 'Cup Type': p['Cup Type'], 'Cup No': p['Cup No'], 'Pay Date': p['Pay Date'], 'Payout No': p['Payout No'], 'Gets Tickets': p['Gets Tickets'],
        Rank: blank(rank) ? null : rank, 'Rank Used': used,
        Carats: hit.length ? hit[0].Carats : 0,
        'Uma Tickets': tk ? 0 : pick[0]['Uma Tickets'], 'Support Tickets': tk ? 0 : pick[0]['Support Tickets'],
      };
    });
  }
  function tinhDay(S, gBal, dmReward, dmEvent, tPay, tBan, tSel, dmEventPay) {
    var bal = sortBy(gBal.filter(function (r) { return r.Carats != null; }), [['Date', 1]]);
    var last = bal.length ? bal[bal.length - 1] : null;
    var A = last ? last.Date : S.Today, AC = last ? last.Carats : 0;
    var AU = last && last['Uma Tickets'] != null ? last['Uma Tickets'] : 0, AS = last && last['Support Tickets'] != null ? last['Support Tickets'] : 0;
    var AP = last && last['Paid Carats'] != null ? last['Paid Carats'] : 0;
    var a = ymd(A), start = serial(a.y, a.m, 1);
    function flat(k, r) { var x = dmReward.filter(function (w) { return w.Kind === k && w.Rank === r; }); return x.length ? z(x[0].Carats) : 0; }
    var club = flat('Club', S.ClubRank), tt = flat('Team Trials', S.TeamTrialsClass);
    /* Carat event: có dmEventPay (v3.5) thì cộng đúng ngày game trả từng phần (như carat calc v2.30);
       không có thì cách cũ: Carats Now ngày bắt đầu + Carats Throughout chia đều. Ticket event nhận ngày bắt đầu */
    var evNow = {}, evD = {}, usePay = !!(dmEventPay && dmEventPay.length);
    if (usePay) dmEventPay.forEach(function (p) { if (p['Pay Date'] != null) evD[p['Pay Date']] = (evD[p['Pay Date']] || 0) + z(p.Carats); });
    dmEvent.forEach(function (e) {
      var k = e.Start, o = evNow[k] = evNow[k] || { c: 0, u: 0, s: 0 };
      if (!usePay) o.c += z(e['Carats Now']);
      o.u += z(e['Uma Tickets']); o.s += z(e['Support Tickets']);
      if (!usePay && z(e['Carats Throughout']) !== 0 && e.End != null && e.Start != null) {
        var n = e.End - e.Start + 1;
        for (var d = e.Start; d < e.Start + n; d++) evD[d] = (evD[d] || 0) + e['Carats Throughout'] / n;
      }
    });
    var pay = {};
    tPay.forEach(function (p) { var o = pay[p['Pay Date']] = pay[p['Pay Date']] || { c: 0, u: 0, s: 0 }; o.c += z(p.Carats); o.u += z(p['Uma Tickets']); o.s += z(p['Support Tickets']); });
    /* Carat trả phí vào: Selector trả phí đã mua (không tính Select Step-Up), nhận ngày mở bán */
    var pin = {};
    (tSel || []).forEach(function (r) { if (r.Buy === 'Yes' && r.Steps == null && z(r['Paid Carats']) > 0 && r.Open != null) pin[r.Open] = (pin[r.Open] || 0) + r['Paid Carats']; });
    var pu = {}, ps = {}, cu = {}, cs = {};
    tBan.forEach(function (b) {
      if (!(b['Paid Pulls'] > 0)) return;
      var t = b['Card Type'] === 'Uma' ? pu : b['Card Type'] === 'Support' ? ps : null;
      if (!t) return;
      t[b['Pay Date']] = (t[b['Pay Date']] || 0) + b['Day 1 Pulls'];
      /* Lượt giảm giá 50 trả phí: tối đa 1 lượt/ngày từ ngày trả tới hết banner; banner đã ghi Paid Carat Pulls thì không tự tính */
      if (b['Paid Carat Pulls'] == null && b.End != null) { var cc = b['Card Type'] === 'Uma' ? cu : cs; cc[b['Pay Date']] = (cc[b['Pay Date']] || 0) + Math.max(0, b.End - b['Pay Date'] + 1); }
      if (b['Pay Date 2'] != null) t[b['Pay Date 2']] = (t[b['Pay Date 2']] || 0) + b['Day 2 Pulls'];
    });
    var tpOn = function (d, dd) { return S.IncludeTrainingPass && S.TrainingPassStart != null && d >= S.TrainingPassStart && dd === S.TrainingPassDay; };
    var base50 = S.CycleStart == null ? A : S.CycleStart;
    var rows = [], pU = 0, pS = 0, pB = 0, pP = 0;
    for (var i = 0; i < S.LedgerDays; i++) {
      var d = start + i, y = ymd(d), after = d > A, mon = y.w === 1, day1 = y.d === 1;
      var login = S.DailyLogin + (mon ? S.MondayBonus : 0);
      var monthly = (tpOn(d, y.d) ? S.TrainingPassCarats : 0) + (day1 ? S.MonthlyAdjust + S.MonthlyGift + (S.IncludeMisc ? S.MiscMonthly : 0) + club : 0);
      var ttv = mon ? tt : 0, en = evNow[d], pp = pay[d];
      var ev = (en ? en.c : 0) + z(evD[d]);
      var cup = pp ? pp.c : 0;
      var md = (d - base50) % S.CycleDays;
      var special = (y.m === 2 && y.d === 14 ? S.HolidayGift : 0) + (y.m === 3 && y.d === 14 ? S.HolidayGift : 0) + (after && md === 0 ? S.CycleGift : 0);
      var income = after ? login + monthly + ttv + ev + cup + special : 0;
      var un = after ? z(pu[d]) : 0, sn = after ? z(ps[d]) : 0;
      var ui = after ? (en ? en.u : 0) + (pp ? pp.u : 0) + (y.d === 2 ? S.ShopUmaTickets : 0) + (tpOn(d, y.d) ? S.TrainingPassTickets : 0) : 0;
      var si = after ? (en ? en.s : 0) + (pp ? pp.s : 0) + (y.d === 2 ? S.ShopSupportTickets : 0) + (tpOn(d, y.d) ? S.TrainingPassTickets : 0) : 0;
      var uu = after ? Math.min(pU + ui, un) : 0, su = after ? Math.min(pS + si, sn) : 0;
      var ul = d < A ? null : d === A ? AU : pU + ui - uu;
      var sl = d < A ? null : d === A ? AS : pS + si - su;
      /* Carat trả phí (như game): lượt giảm giá 50 chỉ bằng carat trả phí, 1 lượt/ngày (DiscountedPaidPulls).
         Lượt 150 luôn trừ carat miễn phí trước; chỉ phần thiếu mới trả bằng carat trả phí (FullPricePaidPulls) */
      var pi = after ? z(pin[d]) : 0, pv = pP + pi, ur = un - uu, sr = sn - su;
      var dc = S.DailyPaidCost, cp = S.CaratsPerPull;
      var ud = after && S.DiscountedPaidPulls && dc > 0 ? Math.min(ur, z(cu[d]), Math.floor(pv / dc)) : 0; pv -= ud * dc;
      var sd = after && S.DiscountedPaidPulls && dc > 0 ? Math.min(sr, z(cs[d]), Math.floor(pv / dc)) : 0; pv -= sd * dc;
      var fa = after ? pB + income : 0, fp = Math.max(0, Math.floor(fa / cp)), sh = Math.max(0, ur - ud + sr - sd - fp);
      var pt = after && S.FullPricePaidPulls ? Math.min(sh, Math.floor(pv / cp)) : 0;
      var uf = Math.min(ur - ud, pt), sf = pt - uf; pv -= pt * cp;
      var pspend = (ud + sd) * dc + (uf + sf) * cp;
      var pl = d < A ? null : d === A ? AP : pP + pi - pspend;
      var spend = (ur - ud - uf + sr - sd - sf) * cp;
      var b2 = d < A ? null : d === A ? AC : pB + income - spend;
      pU = z(ul); pS = z(sl); pB = z(b2); pP = z(pl);
      rows.push({ Date: d, Login: login, Monthly: monthly, 'Team Trials': ttv, Event: ev, 'CM LoH': cup, Special: special, Income: income,
        'Uma Pulls Needed': un, 'Uma Tickets In': ui, 'Uma Tickets Used': uu, 'Uma Tickets Left': ul,
        'Support Pulls Needed': sn, 'Support Tickets In': si, 'Support Tickets Used': su, 'Support Tickets Left': sl,
        'Paid In': pi, 'Uma Discounted Pulls': ud, 'Uma Paid Pulls': uf, 'Support Discounted Pulls': sd, 'Support Paid Pulls': sf, 'Paid Spend': pspend, 'Paid Left': pl,
        Spend: spend, Balance: b2 });
    }
    return rows;
  }
  function tinhMonth(tDay) {
    var first = Math.min.apply(null, tDay.map(function (r) { return r.Date; }));
    var out = [];
    for (var k = 0; k < 18; k++) {
      var m = addMonths(first, k), e = eom(m);
      var x = tDay.filter(function (r) { return r.Date >= m && r.Date <= e; });
      var b = tDay.filter(function (r) { return r.Date <= e && r.Balance != null; });
      var s = function (c) { return sum(x.map(function (r) { return r[c]; })); };
      out.push({ Month: m, Login: s('Login'), Monthly: s('Monthly'), 'Team Trials': s('Team Trials'), Event: s('Event'), 'CM LoH': s('CM LoH'),
        Special: s('Special'), Income: s('Income'), Spend: s('Spend'), 'End Balance': b.length ? b[b.length - 1].Balance : null });
    }
    return out;
  }
  function tinhCheck(S, I, R) {
    var T = S.Today, cnt = function (l) { return l.length; };
    var dup = function (l) { var x = l.filter(function (v) { return !blank(v); }); var u = {}; x.forEach(function (v) { u[String(v)] = 1; }); return x.length - Object.keys(u).length; };
    var nhUma = (I.dmUma && I.dmUma.length ? I.dmUma : (I.nhUma || [])).filter(function (r) { return !blank(r['Uma ID']); });
    var UIds = nhUma.map(function (r) { return +r['Uma ID']; });
    var SIds = I.dmSupport.map(function (r) { return r['Card ID']; });
    var BC = I.dmBannerCard, B = R.tinhBanner, Cup = R.tinhCup;
    var noId = {}; BC.forEach(function (r) { if (r['Card ID'] == null) noId[r['Banner Key']] = 1; });
    var balC = sortBy(R.gopBalance.filter(function (r) { return r.Carats != null; }), [['Date', 1]]);
    var Last = balC.length ? balC[balC.length - 1] : null, Anchor = Last ? Last.Date : null;
    var D = R.tinhDay, Sel = R.tinhSelector;
    var Ranks = I.dmRank.filter(function (r) { return r.Kind === 'CM' || r.Kind === 'LoH'; }).map(function (r) { return r.Rank; });
    var Own = I.dmOwned, Team = R.gopTeam;
    var Konst = (I.nhConstant || []).filter(function (r) { return !blank(r.Name); });
    var NP = (I.nhPull || []).filter(function (r) { return !blank(r['Banner Key']); });
    var NS = (I.nhSelector || []).filter(function (r) { return !blank(r['Selector ID']); });
    var NC = (I.nhCup || []).filter(function (r) { return !blank(r['Cup Key']); });
    var BKeys = I.dmBanner.map(function (r) { return r['Banner Key']; }), SelKeys = I.dmSelector.map(function (r) { return r['Selector ID']; }), CupKeys = I.dmCup.map(function (r) { return r['Cup Key']; });
    var has = function (l, v) { return l.indexOf(v) >= 0; };
    var rc = function (t, f) { return t.filter(f).length; };
    var dMin = Math.min.apply(null, D.map(function (r) { return r.Date; })), dMax = Math.max.apply(null, D.map(function (r) { return r.Date; }));
    var rk = function (v) { return !blank(v); };
    var U2 = Own.filter(function (r) { return r['Card Type'] === 'Uma'; });
    var rows = [
      [1, 'Uma ID bị trùng', dup(UIds), 'Mỗi outfit chỉ có 1 dòng'],
      [2, 'Card ID Support bị trùng', dup(SIds), 'Lỗi nguồn API/GameTora'],
      [3, 'Uma trong banner chưa có ở danh mục Uma', cnt(BC.filter(function (r) { return r['Card Type'] === 'Uma' && r['Card ID'] != null && !has(UIds, r['Card ID']); })), 'Chờ lần tải dữ liệu game kế tiếp'],
      [4, 'Support trong banner không có ở dmSupport', cnt(BC.filter(function (r) { return r['Card Type'] === 'Support' && r['Card ID'] != null && !has(SIds, r['Card ID']); })), 'Chờ lần tải dữ liệu game kế tiếp'],
      [5, 'Thẻ trong banner thiếu ID', rc(BC, function (r) { return r['Card ID'] == null; }), 'Lỗi nguồn API (tên file ảnh không có ID)'],
      [6, 'Banner kết thúc trước khi bắt đầu', rc(B, function (r) { return r.End < r.Start; }), 'Lỗi nguồn API'],
      [7, 'Banner (không phải banner chọn) không có thẻ nào', rc(B, function (r) { return r['Card Count'] === 0 && r['New or Rerun'] !== 'Choice banner'; }), 'Lỗi nguồn API'],
      [8, 'Event kết thúc trước khi bắt đầu', rc(I.dmEvent, function (r) { return r.End != null && r.Start != null && r.End < r.Start; }), 'Lỗi nguồn API'],
      [9, 'Ngày mốc nằm ngoài sổ carat', Anchor == null ? 1 : Anchor >= dMin && Anchor <= dMax ? 0 : 1, 'Ghi số dư mới bằng Log'],
      [10, 'Banner chọn Pull nhưng ngày trừ trước ngày mốc (không được tính)', Anchor == null ? 0 : rc(B, function (r) { return r.Plan === 'Pull' && r['Pay Date'] <= Anchor && r['Actual Pulls'] == null; }), 'Bình thường với banner đã qua: carat thật đã nằm trong số dư ngày mốc'],
      [11, 'Actual Pulls lớn hơn số lượt dự kiến', rc(B, function (r) { return r['Actual Pulls'] != null && r.Pulls > 0 && r['Actual Pulls'] > r.Pulls; }), 'Có thể bạn pull thêm sau khi ra thẻ — kiểm tra lại'],
      [12, 'Dữ liệu API có vẻ cũ', rc(B, function (r) { return r['Date Source'] === 'Predicted' && r.End < T - 7; }) + rc(Cup, function (r) { return r['Date Source'] === 'Predicted' && r.End != null && r.End < T - 7; }) + (rc(B, function (r) { return r.Start > T; }) === 0 ? 1 : 0), 'Kiểm tra tác vụ tải dữ liệu game'],
      [13, 'Banner chọn Pull nhưng đã có đủ thẻ', rc(B, function (r) { return r.Plan === 'Pull' && r['New or Rerun'] !== 'Choice banner' && !noId[r['Banner Key']] && ((r['Card Type'] === 'Uma' && r['Not Owned'] === 0) || (r['Card Type'] === 'Support' && r['Not MLB'] === 0)); }), 'Có thể bỏ Pull để tiết kiệm carat (banner có thẻ thiếu ID không tính ở đây)'],
      [14, 'Ghi hạng cho kỳ chưa kết thúc', rc(Cup, function (r) { return rk(r.Rank) && r.End != null && r.End >= T; }), 'Chỉ ghi hạng sau khi kỳ kết thúc'],
      [15, 'Carat hoặc ticket ở dòng mốc bị âm', Last == null ? 0 : (Last.Carats < 0 ? 1 : 0) + (Last['Uma Tickets'] != null && Last['Uma Tickets'] < 0 ? 1 : 0) + (Last['Support Tickets'] != null && Last['Support Tickets'] < 0 ? 1 : 0), 'Sửa số dư mới nhất'],
      [16, 'Selector: thẻ chọn không tìm thấy', rc(Sel, function (r) { return r['Card ID'] === 'Not found'; }), 'Chọn lại tên thẻ đúng như cột Display Name'],
      [17, 'Hạng ở Nhật ký PvP không hợp lệ', rc(Cup, function (r) { return rk(r.Rank) && !has(Ranks, r.Rank); }), 'Chọn hạng trong danh sách'],
      [18, 'Uma trong companion chưa có ở danh mục Uma', cnt(U2.filter(function (r) { return !has(UIds, r.ID); })), 'Chờ lần tải dữ liệu game kế tiếp'],
      [19, 'Dữ liệu companion trống', (U2.length === 0 ? 1 : 0) + (rc(Own, function (r) { return r['Card Type'] === 'Support'; }) === 0 ? 1 : 0), 'Mở UmaLadder Companion cho nó đồng bộ'],
      [20, 'Nhật ký số dư quá 35 ngày chưa cập nhật', Anchor == null ? 1 : T - Anchor > 35 ? 1 : 0, 'Ghi số dư mới bằng Log'],
      [21, 'Dòng mốc thiếu ticket', Last == null ? 1 : Last['Uma Tickets'] == null || Last['Support Tickets'] == null ? 1 : 0, 'Ghi đủ 2 loại ticket ở dòng mới nhất'],
      [22, 'Đội hình: Cup Key không có trong danh mục', rc(Team, function (r) { return r['Cup Exists'] === 'No'; }), 'Sửa Cup Key (dạng CM-23)'],
      [23, 'Wins lớn hơn Races', rc(Cup, function (r) { return r.Wins != null && r.Races != null && r.Wins > r.Races; }), 'Sửa Wins / Races'],
      [24, 'Uma ở Slot 1 khác My Uma trong Nhật ký PvP', rc(Team, function (r) { return r['Matches Log'] === 'No'; }), 'Sửa cho khớp'],
      [25, 'Uma ở Đội hình không có trong danh sách Uma', rc(Team, function (r) { return r['Uma Valid'] === 'No'; }), 'Chọn Uma đúng như cột Display Name ở dmUma'],
      [26, 'Có Wins mà thiếu Races (hoặc ngược lại)', rc(Cup, function (r) { return (r.Wins == null) !== (r.Races == null); }), 'Ghi đủ cả hai'],
      [27, 'Hằng số bị trống hoặc không phải số', rc(Konst, function (r) { return typeof r.Value !== 'number'; }), 'Sửa ở Cài đặt → Nâng cao'],
      [28, 'Khoá bị trùng ở bảng nhập (nhPull / nhSelector / nhCup)', dup(NP.map(function (r) { return String(r['Banner Key']); })) + dup(NS.map(function (r) { return String(r['Selector ID']); })) + dup(NC.map(function (r) { return String(r['Cup Key']); })), 'Mỗi khoá chỉ 1 dòng: xoá dòng thừa'],
      [29, 'Khoá ở bảng nhập không có trong danh mục', cnt(NP.filter(function (r) { return !has(BKeys, String(r['Banner Key'])); })) + cnt(NS.filter(function (r) { return !has(SelKeys, String(r['Selector ID'])); })) + cnt(NC.filter(function (r) { return !has(CupKeys, String(r['Cup Key'])); })), 'Banner Key dạng 73-Support, Cup Key dạng CM-23'],
      [30, 'API carat calc thiếu trường Oishi cần', z(I.apiMissing), I.apiFix || 'API carat calc đã đổi tên hoặc bỏ trường']
    ];
    var known = [3, 5];
    return rows.map(function (r) { return { No: r[0], Check: r[1], Errors: r[2], Fix: r[3], Result: r[2] === 0 ? 'OK' : 'Check', Known: known.indexOf(r[0]) >= 0 && r[2] > 0 ? 'Yes' : null }; });
  }
  function rpUpcoming(S, tBan) {
    return tBan.filter(function (b) { return b.End >= S.Today; }).slice(0, 10).map(function (b) {
      var o = {}; ['Start', 'End', 'Card Type', 'Cards', 'New or Rerun', 'Not Owned', 'Free Pulls', 'Plan', 'Status', 'Paid Pulls', 'Pay Date'].forEach(function (f) { o[f] = b[f]; }); return o;
    });
  }
  function rpCups(S, tCup, tPay) {
    var C = tCup.filter(function (c) { return c.End != null && c.End >= S.Today; });
    var U = C.filter(function (c) { return c['Cup Type'] === 'CM'; }).slice(0, 2).concat(C.filter(function (c) { return c['Cup Type'] === 'LoH'; }).slice(0, 1));
    var ru = {}; tPay.forEach(function (p) { if (!(p['Cup Key'] in ru)) ru[p['Cup Key']] = p['Rank Used']; });
    return U.map(function (c) {
      var o = {}; ['Cup Key', 'Name', 'Track', 'Surface', 'Distance', 'Length (m)', 'Start', 'End', 'Finals'].forEach(function (f) { o[f] = c[f]; });
      o['Rank Used'] = ru[c['Cup Key']] === undefined ? null : ru[c['Cup Key']]; return o;
    });
  }

  /* ---------- chạy toàn bộ ---------- */
  // I = { today, nhConstant, nhSetting, nhBalance, nhPull, nhSelector, nhCup, nhTeam, nhMilestone, nhUma,
  //       dmBanner, dmBannerCard, dmUma, dmSupport, dmOwned, dmCup, dmPayout, dmReward, dmRank, dmEvent, dmEventPay, dmCampaign, dmScenario, dmSelector,
  //       apiMissing, apiFix (Kiểm tra #30: Excel đọc API, web lấy lại kết quả),
  //       log (nhap.json), priv (nhap_rieng.json) }
  /* v4.0: Cài đặt / Hằng số sửa ở Log (nhap.json cfg, khoá "S:Tên" / "C:Tên") thắng bảng nền, như Excel query cfg */
  function applyCfg(I) {
    var L = ((I.log && I.log.cfg) || []).filter(function (x) { return x && !x.del && /^[SC]:/.test(String(x.k)); });
    if (!L.length) return I;
    var ov = function (rows, p) {
      var out = (rows || []).map(function (r) { return Object.assign({}, r); });
      L.filter(function (x) { return String(x.k).slice(0, 2) === p; }).forEach(function (x) {
        var n = String(x.k).slice(2), r = out.filter(function (o) { return String(o.Name) === n; })[0];
        if (r) r.Value = x.v; else out.push({ Name: n, Value: x.v });
      });
      return out;
    };
    return Object.assign({}, I, { nhConstant: ov(I.nhConstant, 'C:'), nhSetting: ov(I.nhSetting, 'S:') });
  }
  function run(I) {
    I = applyCfg(I);
    var S = cfg(I.nhConstant, I.nhSetting, I.today);
    var R = { cfg: S, nhConstant: I.nhConstant, nhSetting: I.nhSetting };
    R.gopPull = gopPull(I.nhPull, I.log);
    R.gopSelector = gopSelector(I.nhSelector, I.log);
    R.gopCup = gopCup(I.nhCup, I.log, I.priv);
    R.gopBalance = gopBalance(I.nhBalance, I.log, I.priv);
    R.gopTeam = gopTeam(I.nhTeam, I.log, I.dmUma, I.dmCup, R.gopCup);
    R.gopMilestone = gopMilestone(I.nhMilestone, I.priv);
    R.tinhSelector = tinhSelector(S, I.dmSelector, R.gopSelector, I.dmUma, I.dmSupport);
    R.tinhSupport = tinhSupport(I.dmSupport, R.tinhSelector);
    R.tinhBannerCard = tinhBannerCard(I.dmBannerCard, I.dmUma, R.tinhSupport, R.gopPull);
    R.tinhBanner = tinhBanner(S, I.dmBanner, R.gopPull, R.tinhBannerCard, I.dmCampaign, I.dmScenario);
    R.tinhCup = tinhCup(S, I.dmCup, R.gopCup);
    R.tinhPayout = tinhPayout(S, I.dmPayout, R.tinhCup, I.dmRank, I.dmReward);
    R.tinhDay = tinhDay(S, R.gopBalance, I.dmReward, I.dmEvent, R.tinhPayout, R.tinhBanner, R.tinhSelector, I.dmEventPay);
    R.tinhMonth = tinhMonth(R.tinhDay);
    R.tinhCheck = tinhCheck(S, I, R);
    R.rpUpcoming = rpUpcoming(S, R.tinhBanner);
    R.rpCups = rpCups(S, R.tinhCup, R.tinhPayout);
    return R;
  }
  /* Lấy lại danh mục đã bỏ tải ra sheet (v3.1) từ các bảng tinh tương ứng */
  function catalogFromTinh(T) {
    var pick = function (rows, cols) { return rows.map(function (r) { var o = {}; cols.forEach(function (c) { o[c] = r[c] === undefined ? null : r[c]; }); return o; }); };
    return {
      dmBannerCard: pick(T.tinhBannerCard, ['Banner Key', 'Banner ID', 'Card Type', 'Card ID', 'Name', 'Class', 'Limited', 'Start', 'End']),
      dmPayout: pick(T.tinhPayout, ['Cup Key', 'Cup Type', 'Cup No', 'Pay Date', 'Payout No', 'Gets Tickets']),
      dmSupport: T.tinhSupport.map(function (r) { var o = Object.assign({}, r); delete o['From Selector']; delete o['Expected LB']; return o; }),
    };
  }
  /* Nén bảng dạng cột để gửi lên điện thoại: {c:[tên cột], r:[[giá trị]]} */
  function pack(e) {
    var o = {};
    Object.keys(e).forEach(function (k) {
      var t = e[k];
      if (!Array.isArray(t)) { o[k] = t; return; }
      var cols = [];
      t.forEach(function (r) { Object.keys(r).forEach(function (c) { if (cols.indexOf(c) < 0) cols.push(c); }); });
      o[k] = { c: cols, r: t.map(function (r) { return cols.map(function (c) { var v = r[c]; return v === undefined || v === '' ? null : v; }); }) };
    });
    return o;
  }
  function unpack(e) {
    var o = {};
    Object.keys(e).forEach(function (k) {
      var t = e[k];
      if (!t || !t.c || !t.r) { o[k] = t; return; }
      o[k] = t.r.map(function (row) { var r = {}; t.c.forEach(function (c, i) { r[c] = row[i]; }); return r; });
    });
    return o;
  }
  return { run: run, cfg: cfg, applyCfg: applyCfg, catalogFromTinh: catalogFromTinh, pack: pack, unpack: unpack, util: { serial: serial, fromISO: fromISO, toISO: toISO, dnum: dnum } };
})();
if (typeof module !== 'undefined') module.exports = OE;
