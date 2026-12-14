/* oishi_core.js — bộ tính Oishi cho trang điện thoại. TẠO TỰ ĐỘNG từ dashboard/js (13_engine, 01_excel, 02_common, 03-05, 07-10) + data; không sửa tay. */
(function () {
var lastMod = null, handle = null;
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
      [1, 'Uma ID bị trùng ở sheet Uma', dup(UIds), 'Mỗi outfit chỉ có 1 dòng ở sheet Uma'],
      [2, 'Card ID Support bị trùng', dup(SIds), 'Xem dmSupport (lỗi nguồn API/GameTora)'],
      [3, 'Uma trong banner chưa có ở danh mục Uma', cnt(BC.filter(function (r) { return r['Card Type'] === 'Uma' && r['Card ID'] != null && !has(UIds, r['Card ID']); })), 'Refresh All để lấy Uma mới từ GameTora; vẫn thiếu thì thêm dòng vào sheet Uma'],
      [4, 'Support trong banner không có ở dmSupport', cnt(BC.filter(function (r) { return r['Card Type'] === 'Support' && r['Card ID'] != null && !has(SIds, r['Card ID']); })), 'Refresh All; vẫn báo thì xem Bảo trì'],
      [5, 'Thẻ trong banner thiếu ID', rc(BC, function (r) { return r['Card ID'] == null; }), 'Lỗi nguồn API (tên file ảnh không có ID)'],
      [6, 'Banner kết thúc trước khi bắt đầu', rc(B, function (r) { return r.End < r.Start; }), 'Lỗi nguồn API'],
      [7, 'Banner (không phải banner chọn) không có thẻ nào', rc(B, function (r) { return r['Card Count'] === 0 && r['New or Rerun'] !== 'Choice banner'; }), 'Lỗi nguồn API'],
      [8, 'Event kết thúc trước khi bắt đầu', rc(I.dmEvent, function (r) { return r.End != null && r.Start != null && r.End < r.Start; }), 'Lỗi nguồn API'],
      [9, 'Ngày mốc nằm ngoài sổ carat', Anchor == null ? 1 : Anchor >= dMin && Anchor <= dMax ? 0 : 1, 'Ghi 1 dòng có Carats ở Nhật ký số dư'],
      [10, 'Banner chọn Pull nhưng ngày trừ trước ngày mốc (không được tính)', Anchor == null ? 0 : rc(B, function (r) { return r.Plan === 'Pull' && r['Pay Date'] <= Anchor && r['Actual Pulls'] == null; }), 'Bình thường với banner đã qua: carat thật đã nằm trong số dư ngày mốc'],
      [11, 'Actual Pulls lớn hơn số lượt dự kiến', rc(B, function (r) { return r['Actual Pulls'] != null && r.Pulls > 0 && r['Actual Pulls'] > r.Pulls; }), 'Có thể bạn pull thêm sau khi ra thẻ — kiểm tra lại'],
      [12, 'Dữ liệu API có vẻ cũ', rc(B, function (r) { return r['Date Source'] === 'Predicted' && r.End < T - 7; }) + rc(Cup, function (r) { return r['Date Source'] === 'Predicted' && r.End != null && r.End < T - 7; }) + (rc(B, function (r) { return r.Start > T; }) === 0 ? 1 : 0), 'Refresh All. Vẫn báo → API lỗi hoặc đã đổi: xem Bảo trì'],
      [13, 'Banner chọn Pull nhưng đã có đủ thẻ', rc(B, function (r) { return r.Plan === 'Pull' && r['New or Rerun'] !== 'Choice banner' && !noId[r['Banner Key']] && ((r['Card Type'] === 'Uma' && r['Not Owned'] === 0) || (r['Card Type'] === 'Support' && r['Not MLB'] === 0)); }), 'Có thể bỏ Pull để tiết kiệm carat (banner có thẻ thiếu ID không tính ở đây)'],
      [14, 'Ghi hạng cho kỳ chưa kết thúc', rc(Cup, function (r) { return rk(r.Rank) && r.End != null && r.End >= T; }), 'Chỉ ghi hạng sau khi kỳ kết thúc'],
      [15, 'Carat hoặc ticket ở dòng mốc bị âm', Last == null ? 0 : (Last.Carats < 0 ? 1 : 0) + (Last['Uma Tickets'] != null && Last['Uma Tickets'] < 0 ? 1 : 0) + (Last['Support Tickets'] != null && Last['Support Tickets'] < 0 ? 1 : 0), 'Sửa dòng mới nhất ở Nhật ký số dư'],
      [16, 'Selector: thẻ chọn không tìm thấy', rc(Sel, function (r) { return r['Card ID'] === 'Not found'; }), 'Chọn lại tên thẻ đúng như cột Display Name'],
      [17, 'Hạng ở Nhật ký PvP không hợp lệ', rc(Cup, function (r) { return rk(r.Rank) && !has(Ranks, r.Rank); }), 'Chọn hạng từ dropdown (danh sách ở dmRank)'],
      [18, 'Uma trong companion chưa có ở danh mục Uma', cnt(U2.filter(function (r) { return !has(UIds, r.ID); })), 'Refresh All để lấy Uma mới từ GameTora; vẫn thiếu thì thêm dòng vào sheet Uma'],
      [19, 'Dữ liệu companion trống', (U2.length === 0 ? 1 : 0) + (rc(Own, function (r) { return r['Card Type'] === 'Support'; }) === 0 ? 1 : 0), 'Mở UmaLadder Companion, đồng bộ rồi Refresh All'],
      [20, 'Nhật ký số dư quá 35 ngày chưa cập nhật', Anchor == null ? 1 : T - Anchor > 35 ? 1 : 0, 'Mở game, ghi 1 dòng mới (Log hoặc sheet Nhật ký số dư)'],
      [21, 'Dòng mốc thiếu ticket', Last == null ? 1 : Last['Uma Tickets'] == null || Last['Support Tickets'] == null ? 1 : 0, 'Ghi đủ 2 loại ticket ở dòng mới nhất'],
      [22, 'Đội hình: Cup Key không có trong danh mục', rc(Team, function (r) { return r['Cup Exists'] === 'No'; }), 'Sửa Cup Key ở sheet Đội hình (dạng CM-23)'],
      [23, 'Wins lớn hơn Races', rc(Cup, function (r) { return r.Wins != null && r.Races != null && r.Wins > r.Races; }), 'Sửa Wins / Races'],
      [24, 'Uma ở Slot 1 khác My Uma trong Nhật ký PvP', rc(Team, function (r) { return r['Matches Log'] === 'No'; }), 'Sửa cho khớp (xem cột Matches Log ở gopTeam)'],
      [25, 'Uma ở Đội hình không có trong danh sách Uma', rc(Team, function (r) { return r['Uma Valid'] === 'No'; }), 'Chọn Uma đúng như cột Display Name ở dmUma'],
      [26, 'Có Wins mà thiếu Races (hoặc ngược lại)', rc(Cup, function (r) { return (r.Wins == null) !== (r.Races == null); }), 'Ghi đủ cả hai'],
      [27, 'Hằng số bị trống hoặc không phải số', rc(Konst, function (r) { return typeof r.Value !== 'number'; }), 'Sửa cột Value ở sheet Hằng số'],
      [28, 'Khoá bị trùng ở bảng nhập (nhPull / nhSelector / nhCup)', dup(NP.map(function (r) { return String(r['Banner Key']); })) + dup(NS.map(function (r) { return String(r['Selector ID']); })) + dup(NC.map(function (r) { return String(r['Cup Key']); })), 'Mỗi khoá chỉ 1 dòng: xoá dòng thừa'],
      [29, 'Khoá ở bảng nhập không có trong danh mục', cnt(NP.filter(function (r) { return !has(BKeys, String(r['Banner Key'])); })) + cnt(NS.filter(function (r) { return !has(SelKeys, String(r['Selector ID'])); })) + cnt(NC.filter(function (r) { return !has(CupKeys, String(r['Cup Key'])); })), 'Chọn khoá từ dropdown (Banner Key dạng 73-Support, Cup Key dạng CM-23)'],
      [30, 'API carat calc thiếu trường Oishi cần', z(I.apiMissing), I.apiFix || 'Refresh All. Vẫn báo → API carat calc đã đổi tên hoặc bỏ trường']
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
/* Bản dịch tiếng Anh. Sửa chữ hiển thị ở đây: khoá là tiếng Việt, giá trị là tiếng Anh. */
'use strict';

/* Từ điển cho hàm T() (01_excel.js) */
var EN = {
  '{n} ngày nữa mở': 'Opens in {n} days',
  'Còn {n} ngày': '{n} days left',
  '{n} bản chắc chắn': '{n} guaranteed',
  'Thêm ≥1 bản: {p}%': '≥1 extra copy: {p}%',
  'Mở đăng ký': 'Registration',
  'Đóng ĐK Finals': 'Finals reg. closes',
  'Lịch CM {n} · {c}': 'CM {n} schedule · {c}',
  'Giờ Việt Nam · ước tính theo mẫu lịch CM': 'Vietnam time · estimated from the usual CM pattern',
  'còn {d} ngày {h} giờ': 'in {d}d {h}h',
  'còn {h} giờ {m} phút': 'in {h}h {m}m',
  'Trang chủ': 'Home',
  'Lịch banner': 'Banners',
  'Bộ sưu tập': 'Collection',
  Carat: 'Carats',
  'Kiểm tra': 'Checks',
  'Kiểm tra dữ liệu': 'Data Checks',
  'Sưu tập': 'Collection',
  Khác: 'More',
  Banner: 'Banners',
  'Xem tất cả →': 'See all →',
  'Chi tiết →': 'Details →',
  'Tài khoản': 'Account',
  'Kế hoạch pull': 'Pull Plan',
  'Excel lưu': 'Excel saved',
  'Tải lại': 'Reload',
  'Đổi file': 'Change file',
  'Tự làm mới': 'Auto refresh',
  'Chọn file Oishi_Main.xlsx': 'Choose Oishi_Main.xlsx',
  'Mở lại': 'Reopen',
  'Kéo thả file Excel vào đây hoặc bấm nút bên dưới.': 'Drop the Excel file here or press the button below.',
  'Trang chỉ đọc file, không sửa Excel. Chrome/Edge nhớ file cho lần sau.':
    'The page only reads the file and never edits Excel. Chrome/Edge remembers the file for next time.',
  'Đang dùng dữ liệu lưu lần trước. Bấm Tải lại để đọc bản mới.':
    'Showing the last saved data. Press Reload to read the latest file.',
  'Excel đang ghi file, thử lại sau vài giây.': 'Excel is writing the file, try again in a few seconds.',
  'Không thấy bảng tblSoCarat. Có phải Oishi_Main.xlsx?': 'tblSoCarat not found. Is this Oishi_Main.xlsx?',
  'Không mở lại được file': 'Could not reopen the file',
  'CHÀO TRAINER · HÔM NAY {d}': 'HELLO TRAINER · TODAY {d}',
  carat: 'carats',
  'Thu 30 ngày tới': 'Next 30 days',
  '· trung bình': '· avg',
  '/ngày': '/day',
  'Mốc thật {v} · {d}': 'Last real count {v} · {d}',
  'Độ an toàn kế hoạch': 'Plan safety',
  'Điểm đáy 6 tháng · {d}': '6-month low · {d}',
  'Hết carat nếu giữ kế hoạch': 'Carats run out on this plan',
  'Còn ~{n} ngày': '~{n} days left',
  'Không hết trong dự báo': 'Not within forecast',
  'Banner đánh Pull sắp tới': 'Upcoming Pull banners',
  'Trong 60 ngày': 'Within 60 days',
  'Pull kế tiếp': 'Next Pull',
  'Còn {n} ngày': '{n} days left',
  'Hôm nay': 'Today',
  'Banner Uma ': 'Uma Banner',
  'Banner Support ': 'Support Banner',
  'Pity {n} lượt': 'Pity {n} pulls',
  'Đã đánh Pull': 'Marked Pull',
  Mới: 'New',
  Rerun: 'Rerun',
  'Chưa có banner Pull nào sắp tới. Đánh "Pull" bằng nút Log hoặc ở sheet Kế hoạch pull.':
    'No upcoming Pull banner. Mark "Pull" with the Log button or in the Kế hoạch pull sheet.',
  'Pull trước': 'Last pull',
  'Mở banner': 'Banner opens',
  'Ngày pull': 'Pull day',
  'Số dư trước pull': 'Balance before pull',
  Chi: 'Spend',
  '· Còn': '· Left',
  '{n} ngày': '{n} days',
  'Mở Lịch banner đầy đủ và kế hoạch pull →': 'Open the full banner schedule and pull plan →',
  'Kết quả CM gần đây': 'Recent CM Results',
  'Các banner trên Global từ sheet Banner, banner đã đánh Pull và số carat còn dư sau kế hoạch.':
    'Global banners from the Banner sheet, banners marked Pull and the carats left after the plan.',
  'Kế hoạch': 'Plan',
  Bảng: 'Table',
  'Dòng thời gian': 'Timeline',
  'Cả hai': 'Both',
  'Banner Uma': 'Uma Banners',
  'Banner Support': 'Support Banners',
  'Chỉ banner đánh Pull': 'Only Pull banners',
  'Ẩn banner đã qua': 'Hide past banners',
  'Hiện banner đặc biệt': 'Show special banners',
  'Kế hoạch của bạn': 'Your Plan',
  'Tìm theo tên Uma hoặc thẻ…': 'Search by Uma or card name…',
  'Đã qua': 'Ended',
  'Đang mở': 'Live',
  'Bỏ qua': 'Skip',
  'Thời gian': 'Period',
  '{n} banner': '{n} banners',
  'Không có banner khớp bộ lọc': 'No banners match the filters',
  'Không có dòng nào khớp bộ lọc': 'No rows match the filters',
  'CÒN DƯ SAU KẾ HOẠCH': 'LEFT OVER AFTER PLAN',
  'Sau lần pull cuối {d}, khoảng {n} lượt dư': 'After the last pull on {d}, about {n} spare pulls',
  'BANNER PULL': 'PULL BANNERS',
  'Sắp tới': 'Upcoming',
  '6 tháng tới': 'Next 6 months',
  'Tính trong 6 tháng tới. Sau đó còn {n} banner Pull nữa.':
    'Counted over the next 6 months. {n} more Pull banners after that.',
  'TỔNG CHI': 'TOTAL SPEND',
  'Carat dự kiến trừ': 'Projected carat spend',
  'THU / NGÀY': 'INCOME / DAY',
  'Trung bình 30 ngày tới': 'Next 30-day average',
  'ĐANG SĂN': 'CHASING',
  'NGÀY TRỪ': 'SPEND DAY',
  TRƯỚC: 'BEFORE',
  CHI: 'SPEND',
  CÒN: 'LEFT',
  'Tháng {m}/{y}': '{M} {y}',
  'Dự kiến': 'Estimated',
  Loại: 'Kind',
  'Số dư carat 12 tháng tới': 'Carat Balance, Next 12 Months',
  'Số dư dự kiến': 'Projected balance',
  'Ngày trừ carat': 'Spend day',
  'Điểm đáy': 'Lowest point',
  'Quà chọn thẻ': 'Selector Gifts',
  Đợt: 'Event',
  'Ngày (ước tính)': 'Date (est.)',
  'Thẻ chọn': 'Pick',
  'Tình trạng': 'Status',
  Thẻ: 'Card',
  'Loại thẻ': 'Type',
  'Ưu tiên': 'Priority',
  'Đã có': 'Owned',
  'Banner kế tiếp': 'Next banner',
  'Pull?': 'Pull?',
  'Carat cần thêm': 'Carats needed',
  'Số dư ngày pull': 'Balance on pull day',
  'Còn dư': 'Left',
  'Trạng thái': 'Status',
  Đủ: 'Enough',
  Thiếu: 'Short',
  Chưa: 'No',
  Có: 'Yes',
  Đáy: 'Low',
  'Uma và Support từ sheet Uma, Support; cột Đã có lấy từ companion qua Power Query.':
    'Uma and Support from the Uma and Support sheets; Owned comes from companion data via Power Query.',
  'Danh sách': 'List',
  Album: 'Album',
  'Cho phép đọc lại thư mục': 'Allow folder access again',
  'Khoảnh khắc chiến thắng': 'Winning moment',
  'Trận chung kết': 'The final',
  Bạn: 'You',
  'Bảng kết quả đầy đủ': 'Full results',
  'Kỹ năng {n} kích hoạt trong trận': 'Skills {n} activated',
  '{n} vượt lên dẫn đầu khi còn {m} m': '{n} took the lead with {m} m to go',
  '{n} bắt đầu nước rút cuối ở mét {d} (còn {m} m)': '{n} started the last spurt at {d} m ({m} m to go)',
  'Từ hạng {a} lên hạng {b} trong chặng cuối': 'From {a}th to {b}th in the final leg',
  'Về nhất, hơn hạng 2 {s} giây': 'Won by {s} s',
  'Kém người thắng {s} giây': '{s} s behind the winner',
  'Đã có replay của {n} kỳ CM (thư mục Saved races)': 'Replays for {n} CMs loaded (Saved races folder)',
  'Kết nối thư mục replay để xem khoảnh khắc từng trận CM': 'Connect the replay folder to see each CM final',
  'Đọc lại / đổi thư mục': 'Reload / change folder',
  'Chọn thư mục Champions meeting': 'Pick the Champions meeting folder',
  'Cần Chrome hoặc Edge': 'Needs Chrome or Edge',
  'Mở hết': 'Expand all',
  'Thu gọn hết': 'Collapse all',
  'Thu gọn': 'Collapse',
  'Xem thêm {n} banner': 'Show {n} more banners',
  'Sở hữu': 'Owned',
  'Tủ cúp': 'Trophy cabinet',
  Vàng: 'Gold',
  Bạc: 'Silver',
  Đồng: 'Bronze',
  Khác: 'Other',
  'Bấm vào cúp để xem chi tiết': 'Click a trophy for details',
  'Huy chương LoH': 'LoH medals',
  'Chưa có kết quả LoH nào. Ghi hạng bằng nút Log hoặc cột Rank ở sheet Nhật ký PvP.':
    'No LoH results yet. Enter the rank with the Log button or the Rank column of the Nhật ký PvP sheet.',
  Nguồn: 'Source',
  'Mọi nguồn': 'All sources',
  'Ngoài gacha': 'Non-gacha',
  'Xuất cho điện thoại': 'Export for phone',
  'Thiếu bảng {t}': 'Missing table {t}',
  'Bảng {t} thiếu cột: {c}': 'Table {t} is missing columns: {c}',
  'Lỗi khi dựng số liệu: {e}': 'Error while building figures: {e}',
  'File Excel không khớp cấu trúc dashboard cần': 'The Excel file does not match the structure the dashboard needs',
  'các trang liên quan có thể trống hoặc sai': 'related pages may be empty or wrong',
  'Thường do đổi tên bảng/cột hoặc xoá cột. Sửa lại tên trong Excel, hoặc báo AI sửa danh sách REQ trong dashboard.':
    'Usually caused by renaming or deleting a table/column. Restore the name in Excel, or ask the AI to update the REQ list in the dashboard.',
  'Chia theo Lượt cần trả với banner cùng ngày': 'Split by paid pulls with same-day banners',
  'Chưa rõ loại': 'Unknown type',
  'Unique kế thừa': 'Inherited unique',
  'Kỹ năng vàng': 'Gold skill',
  'SSR ngoài gacha': 'Non-gacha SSR',
  'Event cốt truyện': 'Story event',
  'Cốt truyện chính': 'Main story',
  'Nhiệm vụ giới hạn': 'Limited mission',
  'Quà khuyến mãi': 'Promo gift',
  'Shop đổi': 'Shop exchange',
  'Tất cả': 'All',
  'Chưa có': 'Not owned',
  'Tìm theo tên hoặc ID…': 'Search by name or ID…',
  'Uma đã có': 'Uma owned',
  'Support SSR đã có': 'SSR owned',
  'SSR MLB': 'SSR MLB',
  'Tỉ lệ hoàn thành': 'Completion',
  'Không có thẻ nào khớp bộ lọc': 'No cards match the filters',
  Ảnh: 'Image',
  Tên: 'Name',
  'Độ hiếm': 'Rarity',
  Sao: 'Stars',
  'Ra mắt Global': 'Global release',
  'Chỉ hiện {n} thẻ đầu, hãy lọc thêm.': 'Showing the first {n} cards, narrow the filters.',
  'Thu nhập, chi tiêu và số dư dự báo từ sheet Carat, Báo cáo tháng và Nhật ký số dư.':
    'Income, spending and projected balance from the Carat, Báo cáo tháng and Nhật ký số dư sheets.',
  'Hiện có (dự báo)': 'Current (forecast)',
  'Mốc thật': 'Last real count',
  'Thu 30 ngày tới ': 'Income, next 30 days',
  'Cuối tháng này': 'End of this month',
  'Thu, chi theo tháng': 'Monthly Income and Spend',
  Thu: 'In',
  'Số dư cuối tháng': 'Month-end balance',
  'Báo cáo tháng': 'Monthly Report',
  Tháng: 'Month',
  'Tổng thu': 'Total in',
  'Chi (carat)': 'Spend',
  'Đăng nhập': 'Login',
  'Hàng tháng': 'Monthly',
  'Team Trials': 'Team Trials',
  Event: 'Event',
  'CM/LoH': 'CM/LoH',
  'Dịp đặc biệt': 'Special',
  'Nhật ký số dư': 'Balance Log',
  Ngày: 'Date',
  'Dự báo': 'Forecast',
  'Carat thật': 'Real',
  'Chênh lệch': 'Diff',
  'Ghi chú': 'Note',
  '14 ngày tới': 'Next 14 Days',
  'Số dư': 'Balance',
  Tổng: 'Total',
  'CM Hall of Fame': 'CM Hall of Fame',
  'Kết quả CM và LoH từ sheet Nhật ký PvP, lịch từ sheet Giải đấu.':
    'CM and LoH results from the Nhật ký PvP sheet; schedules from the Giải đấu sheet.',
  Platinum: 'Platinum',
  'Group A · Hạng 1': 'Group A · 1st',
  'Tỉ lệ vô địch': 'Win rate',
  '{a} / {b} CM': '{a} / {b} CMs',
  'Kết quả gần nhất': 'Latest result',
  'CM kế tiếp': 'Next CM',
  'Kỷ niệm': 'Memories',
  'Thẻ ': 'Cards',
  'Hạng 1': '1st',
  'Hạng 2': '2nd',
  'Hạng 3': '3rd',
  'Sắp diễn ra': 'Upcoming',
  'Chưa có kết quả': 'No result yet',
  Bạn: 'Me',
  'Đối thủ': 'Opponent',
  Giải: 'Cup',
  'Đường đua': 'Track',
  'Kết quả': 'Result',
  'Về nhất': 'Winner',
  'Về nhì': 'Runner-up',
  'Kịch bản': 'Scenario',
  'League of Heroes': 'League of Heroes',
  'Lịch LoH': 'LoH Schedule',
  'Hạng đạt': 'Rank',
  'Trường đua': 'Course',
  'Cự ly': 'Distance',
  'Bắt đầu': 'Start',
  'Kết thúc': 'End',
  'Group {g} · Hạng {r}': 'Group {g} · {R}',
  'Các phép kiểm tra trong sheet Kiểm tra của Oishi_Main. Trang chỉ hiển thị, sửa lỗi trong Excel.':
    'Checks from the Kiểm tra sheet in Oishi_Main. View only, fix errors in Excel.',
  'Danh sách kiểm tra': 'Check List',
  'Phép kiểm tra': 'Check',
  'Số lỗi': 'Errors',
  'Cách xử lý': 'How to fix',
  'KẾT QUẢ': 'RESULT',
  '{n} mục cần kiểm tra': '{n} item(s) to check',
  'Tất cả OK': 'All OK',
  '{n} phép kiểm tra · Excel lưu {d}': '{n} checks · Excel saved {d}',
  'Thời gian:': 'Period:',
  'Chưa có ảnh banner': 'No banner image yet',
  'Ảnh banner: GameTora · Ảnh nhân vật: Oishi_anh, GameTora, umamusu.wiki · Dữ liệu: Oishi_Main.xlsx · Fan project cá nhân':
    'Banner art: GameTora · Character art: Oishi_anh, GameTora, umamusu.wiki · Data: Oishi_Main.xlsx · Personal fan project',
};

/* Giá trị trong Excel -> tiếng Anh, hàm V() (02_common.js) */
var VAL = {
  Mới: 'New',
  'Dự kiến': 'Est.',
  Đủ: 'Affordable',
  'Uma trong banner không có ở sheet Uma': 'Uma in a banner missing from the Uma sheet',
  'Thẻ trong banner thiếu ID': 'Banner card missing an ID',
};

/* Chữ trong chi tiết cuộc đua, hàm RT() (06_races.js) */
var RT_EN = {
  Bạn: 'You',
  'Bảng kết quả đầy đủ': 'Full results',
  'Cho phép đọc lại thư mục': 'Allow folder access again',
  'Chọn thư mục Champions meeting': 'Pick the Champions meeting folder',
  'Cần Chrome hoặc Edge': 'Needs Chrome or Edge',
  'Khoảnh khắc chiến thắng': 'Winning moment',
  'Kém người thắng {s} giây': '{s} s behind the winner',
  'Kết nối thư mục replay để xem khoảnh khắc từng trận CM':
    'Connect the replay folder to see the details of each CM final',
  'Kỹ năng vàng': 'Gold skill',
  'Kỹ năng {n} kích hoạt trong trận': 'Skills {n} activated in the race',
  'Trận chung kết': 'The final',
  'Từ hạng {a} lên hạng {b} trong chặng cuối': 'From {a} to {b} in the final leg',
  'Unique kế thừa': 'Inherited unique',
  Unique: 'Unique',
  'Về nhất, hơn hạng 2 {s} giây': 'Won by {s} s over 2nd',
  '{n} bắt đầu nước rút cuối ở mét {d} (còn {m} m)': '{n} started the last spurt at {d} m ({m} m to go)',
  '{n} vượt lên dẫn đầu khi còn {m} m': '{n} took the lead with {m} m to go',
  'Đã có replay của {n} kỳ CM (thư mục Saved races)': 'Replays for {n} CMs loaded (Saved races folder)',
  'Đọc lại / đổi thư mục': 'Reload / change folder',
};

/* Tiêu đề ngắn tiếng Anh cho "What's new in Oishi" (trang Home). Khoá = Phiên bản trong sheet Changelog.
   Thêm phiên bản mới thì thêm một dòng ở đây; thiếu dòng thì Home ghi "Data file update". */
var WN_EN = {
  'v1.0': 'First Oishi database',
  'v1.1': 'Banner warnings for short carats',
  'v1.2': 'PvP log, teams and PvP stats',
  'v1.3': 'Event data fixed after an API change',
  'v2.0': 'Oishi_Main split from the practice file',
  'v2.1': 'Second pull day per banner',
  'v2.2': 'Milestones for the Journey page',
  'v2.3': 'Log button feeds Excel',
  'v2.4': 'Paid carats in the balance log',
  'v2.5': 'Selectors tracked',
  'v2.6': 'CM results and teams from the Log',
  'v2.6.1': 'PvP table layout fixed',
  'v2.7': 'Shared constants sheet',
  'v2.7.1': 'Log data loads more reliably',
  'v2.8': 'Smaller, tidier Excel file',
  'v3.0-a': 'New catalogue tables',
  'v3.0-b': 'Carat ledger rebuilt in Power Query',
  'v3.0': 'Oishi_Main v3',
  'v3.1': 'Faster Refresh All',
  'v3.2': 'Paid carats like carat calc',
  'v3.3': 'New Umas added automatically',
};
/* Mã banner Oishi -> mã ảnh banner trên GameTora (dùng khi CDN umacarat thiếu ảnh). */
'use strict';
var GMAP = {
  '67U': 30136,
  '67S': 30137,
  '68U': 30138,
  '68S': 30139,
  '69U': 30140,
  '207S': 30141,
  '70U': 30142,
  '70S': 30143,
  '210U': 30144,
  '210S': 30145,
  '72U': 30146,
  '72S': 30147,
  '150U': 30148,
  '150S': 30149,
  '73U': 30150,
  '73S': 30151,
  '74U': 30152,
  '74S': 30153,
  '75U': 30154,
  '75S': 30155,
  '76U': 30156,
  '76S': 30157,
  '77U': 30158,
  '77S': 30159,
  '78U': 30160,
  '78S': 30161,
  '79U': 30162,
  '79S': 30163,
  '151U': 30164,
  '80U': 30166,
  '80S': 30167,
  '81U': 30168,
  '81S': 30169,
  '82U': 30170,
  '82S': 30171,
  '83U': 30172,
  '83S': 30173,
  '84U': 30174,
  '84S': 30175,
  '85U': 30176,
  '85S': 30177,
  '86U': 30178,
  '86S': 30179,
  '87U': 30180,
  '87S': 30181,
  '88U': 30182,
  '88S': 30183,
  '152U': 30184,
  '152S': 30185,
  '89U': 30186,
  '89S': 30187,
  '90U': 30188,
  '90S': 30189,
  '91U': 30190,
  '91S': 30191,
  '92U': 30192,
  '92S': 30193,
  '93U': 30194,
  '93S': 30195,
  '94U': 30198,
  '94S': 30199,
  '95U': 30200,
  '95S': 30201,
  '96S': 30203,
  '97U': 30204,
  '97S': 30205,
  '98U': 30206,
  '98S': 30207,
  '154U': 30208,
  '99U': 30210,
  '99S': 30211,
  '100U': 30212,
  '100S': 30213,
  '155U': 30214,
  '101U': 30216,
  '101S': 30217,
  '102U': 30218,
  '102S': 30219,
  '156U': 30220,
  '103U': 30222,
  '103S': 30223,
  '157U': 30224,
  '104U': 30226,
  '104S': 30227,
  '105U': 30228,
  '105S': 30229,
  '106U': 30232,
  '106S': 30233,
  '158U': 30234,
  '107U': 30236,
  '107S': 30237,
  '159U': 30238,
  '108U': 30242,
  '108S': 30243,
  '160U': 30244,
  '109U': 30246,
  '109S': 30247,
  '161U': 30250,
  '110U': 30252,
  '110S': 30253,
  '111U': 30256,
  '111S': 30257,
  '162U': 30258,
  '112U': 30260,
  '112S': 30261,
  '113S': 30265,
  '114U': 30268,
  '114S': 30269,
  '115U': 30270,
  '115S': 30271,
  '116U': 30274,
  '116S': 30275,
  '163U': 30276,
  '117U': 30278,
  '117S': 30279,
  '164U': 30282,
  '118U': 30284,
  '118S': 30285,
  '119U': 30288,
  '119S': 30289,
  '165U': 30290,
  '120U': 30292,
  '120S': 30293,
  '121U': 30296,
  '121S': 30297,
  '166U': 30298,
  '122U': 30300,
  '122S': 30301,
  '123U': 30304,
  '123S': 30305,
  '167U': 30306,
  '124U': 30308,
  '124S': 30309,
  '168U': 30312,
  '125U': 30314,
  '125S': 30315,
  '126U': 30318,
  '126S': 30319,
  '169U': 30320,
  '127U': 30322,
  '127S': 30323,
  '128U': 30326,
  '128S': 30327,
  '170U': 30328,
  '129U': 30330,
  '129S': 30331,
  '171U': 30332,
  '130U': 30336,
  '130S': 30337,
  '172U': 30340,
  '131U': 30342,
  '131S': 30343,
  '173U': 30346,
  '132U': 30348,
  '132S': 30349,
  '133U': 30352,
  '133S': 30353,
  '174U': 30354,
  '134U': 30356,
  '134S': 30357,
  '175U': 30360,
  '135U': 30362,
  '135S': 30363,
  '136U': 30364,
  '136S': 30365,
  '137U': 30368,
  '137S': 30369,
  '176U': 30370,
  '138U': 30372,
  '138S': 30373,
  '139U': 30380,
  '139S': 30381,
  '140U': 30378,
  '177U': 30376,
  '141U': 30382,
  '141S': 30383,
  '142U': 30386,
  '142S': 30387,
  '178U': 30388,
  '143U': 30390,
  '143S': 30391,
  '144U': 30394,
  '144S': 30395,
  '179U': 30396,
  '145U': 30398,
  '145S': 30399,
  '180U': 30402,
  '181U': 30404,
  '146U': 30406,
  '146S': 30407,
  '182U': 30408,
  '147U': 30410,
  '147S': 30411,
  '183U': 30414,
  '148U': 30416,
  '148S': 30417,
  '184U': 30420,
  '184S': 30421,
  '185U': 30422,
  '186U': 30424,
  '186S': 30425,
  '187U': 30428,
  '187S': 30429,
  '188U': 30430,
  '189U': 30432,
  '189S': 30433,
  '191U': 30438,
  '191S': 30439,
  '192U': 30440,
  '193U': 30442,
  '193S': 30443,
  '194U': 30446,
  '195U': 30448,
  '195S': 30449,
  '196U': 30452,
  '196S': 30453,
  '197U': 30454,
  '198U': 30456,
  '198S': 30457,
  '199U': 30460,
  '200U': 30462,
  '200S': 30463,
  '201U': 30464,
  '201S': 30465,
  '203U': 30468,
  '203S': 30469,
  '204U': 30470,
  '205U': 30472,
  '205S': 30473,
  '206U': 30476,
  '208U': 30478,
  '208S': 30479,
  '209U': 30482,
  '209S': 30483,
  '69S': 30141,
  '151S': 30165,
  '154S': 30209,
  '155S': 30215,
  '156S': 30221,
  '157S': 30225,
  '158S': 30235,
  '159S': 30239,
  '160S': 30245,
  '161S': 30251,
  '162S': 30259,
  '163S': 30277,
  '164S': 30283,
  '165S': 30291,
  '166S': 30299,
  '167S': 30307,
  '168S': 30313,
  '169S': 30321,
  '170S': 30329,
  '171S': 30333,
  '172S': 30341,
  '173S': 30347,
  '174S': 30355,
  '175S': 30361,
  '176S': 30371,
  '140S': 30379,
  '177S': 30377,
  '178S': 30389,
  '179S': 30397,
  '180S': 30403,
  '181S': 30405,
  '182S': 30409,
  '183S': 30415,
  '185S': 30423,
  '188S': 30431,
  '192S': 30441,
  '194S': 30447,
  '197S': 30455,
  '199S': 30461,
  '204S': 30471,
  '206S': 30477,
  '2U': 30006,
  '3U': 30008,
  '4U': 30010,
  '5U': 30012,
  '6U': 30014,
  '7U': 30016,
  '8U': 30018,
  '9U': 30020,
  '10U': 30022,
  '11U': 30024,
  '12U': 30026,
  '13U': 30028,
  '14U': 30030,
  '15U': 30032,
  '16U': 30034,
  '17U': 30036,
  '18U': 30038,
  '19U': 30040,
  '20U': 30042,
  '21U': 30044,
  '22U': 30046,
  '23U': 30048,
  '24U': 30050,
  '25U': 30052,
  '26U': 30054,
  '27U': 30056,
  '28U': 30058,
  '29U': 30060,
  '30U': 30062,
  '31U': 30064,
  '32U': 30066,
  '33U': 30068,
  '34U': 30070,
  '35U': 30072,
  '36U': 30074,
  '37U': 30076,
  '38U': 30078,
  '39U': 30080,
  '40U': 30082,
  '41U': 30084,
  '42U': 30086,
  '43U': 30088,
  '44U': 30090,
  '45U': 30092,
  '46U': 30094,
  '47U': 30096,
  '48U': 30098,
  '49U': 30100,
  '50U': 30102,
  '51U': 30104,
  '52U': 30106,
  '53U': 30108,
  '54U': 30110,
  '55U': 30112,
  '56U': 30114,
  '57U': 30116,
  '58U': 30118,
  '59U': 30120,
  '61U': 30122,
  '62U': 30124,
  '63U': 30126,
  '64U': 30128,
  '65U': 30132,
  '66U': 30134,
  '2S': 30007,
  '3S': 30009,
  '4S': 30011,
  '5S': 30013,
  '6S': 30015,
  '7S': 30017,
  '8S': 30019,
  '9S': 30021,
  '10S': 30023,
  '11S': 30025,
  '12S': 30027,
  '13S': 30029,
  '14S': 30031,
  '15S': 30033,
  '16S': 30035,
  '17S': 30037,
  '18S': 30039,
  '19S': 30041,
  '20S': 30043,
  '21S': 30045,
  '22S': 30047,
  '23S': 30049,
  '24S': 30051,
  '25S': 30053,
  '26S': 30055,
  '27S': 30057,
  '28S': 30059,
  '29S': 30061,
  '30S': 30063,
  '31S': 30065,
  '32S': 30067,
  '33S': 30069,
  '34S': 30071,
  '35S': 30073,
  '36S': 30075,
  '37S': 30077,
  '38S': 30079,
  '39S': 30081,
  '40S': 30083,
  '41S': 30085,
  '42S': 30087,
  '43S': 30089,
  '44S': 30091,
  '45S': 30093,
  '46S': 30095,
  '47S': 30097,
  '48S': 30099,
  '49S': 30101,
  '50S': 30103,
  '51S': 30105,
  '52S': 30107,
  '53S': 30109,
  '54S': 30111,
  '55S': 30113,
  '56S': 30115,
  '57S': 30117,
  '58S': 30119,
  '59S': 30121,
  '61S': 30123,
  '62S': 30125,
  '63S': 30127,
  '64S': 30129,
  '65S': 30133,
  '66S': 30135,
  '1U': 30004,
  '1S': 30005,
  '149U': 30002,
  '149S': 30003,
};
/* Bảng tra tên file ảnh trên CDN umacaratcalculator (id thẻ -> tên file). Tạo lại khi có thẻ mới. */
var UCM={"BT":{"1":"TM%20Opera%20O.jpg","2":"Mihono%20Bourbon.jpg","3":"Biwa%20Hayahide.jpg","4":"Anime%202025.jpg","5":"Curren%20Chan.jpg","6":"Narita%20Taishen.jpg","7":"Smart%20Falcon.jpg","8":"Narita%20Brain.jpg","9":"Wedding%202025.jpg","10":"Seuin%20Sky.jpg","11":"Hishi%20Amazon.jpg","12":"Fantasy.jpg","13":"Fuji%20Kiseki.jpg","14":"Gold%20City.jpg","15":"Summer.jpg","16":"Meisho%20Doto.jpg","17":"G4ildUoa8AMmW8O.jfif","18":"G5GsFkBbgAA83rK.jfif","19":"G5gYg7wbcAAHxp4.jfif","20":"G6JmVExacAEhSyZ.jfif","21":"G6jWSzgbwAQTeis.jfif","22":"G7HZZmYbQAAwboy.jfif","23":"G7rbf7DaYAAXLIu.jfif","24":"G8KWFuobsAEaytA.jfif","25":"G8e8cFsakAAUYRX.jfif","26":"G9SbO8WasAAkeMZ.jfif","27":"G97pFBsbcAYu2Zl.jfif","28":"G-vH4o1bQAIbJ0N.jfif","29":"G_TMFW5aYAAPG6U.jfif","30":"G_3PNJVbUAEdGIr.jfif","31":"HAbSXWfasAARTbn.jfif","32":"HA6K1m9aQAAKIfD.jfif","33":"HBePA5paoAAmi1O.jfif","34":"HCCQ_KPaMAM5TOC.jfif","35":"HCrdwU5bkAAhxsr.jfif","36":"HDPg6biaUAA3Znc.jfif","37":"HEDAyYgaQAApvAz.jfif","38":"HEXoPqmbgAAUjyc.jfif","39":"HFLHDq-aEAATEpc.jfif","40":"HFvKMkVaUAAkUe-.jfif","41":"HGYW5alasAA-Vqv.jfif","42":"HG3QcaKakAAE0YF.jfif","43":"HHL2ySnbIAAb5sh.jfif","44":"HH_Wp2laIAA-42f.jfif","45":"HIojZD0a4AAO388.jfif","46":"HJcDSZbacAAy-Em.jfif","47":"HKAGa8UbQAADsBT.jfif","48":"HKkJivNbIAEMtS_.jfif","49":"HLIMrZ1bEAAsnWJ.jfif","50":"HLsQ7i6aIAAVVk1.jfif","51":"HMQS8BuaEAAO6po.jfif","52":"HMqC4VDbMAAkJIB.jfif","53":"HNYZMNHbsAAwZcm.jfif","54":"HN3StckacAARfXB.jfif","55":"HORCsq7bsAAaWPF.jfif","56":"HO_ZBccbcAAWatE.jfif","57":"HPjcGTkbIAATjsF.jfif","58":"HQCVqZQbwAAswPJ.jfif","59":"HQmYy31aQAEvSX4.jfif","61":"HRKb52caMAALvkk.jfif","62":"HRpVcnxbQAA40fd.jfif","63":"HSSiIofbYAAWo5O.jfif","64":"HS7u4oIaoAAYxkn.jfif","65":"HTVe3VqbwAAipK_.jfif","66":"HUD1H5HbYAA99qj.jfif","67":"HUn4QfqacAATHIM.jfif","68":"HVGx0GzaUAE48pZ.jfif","69":"HVX8b8BaYAAiJK6.jfif","70":"HWZLPyobIAA8QK8.jfif","72":"HWtxma_bcAAuz20.jfif","73":"HYfEkNTaoAAxXbi.jfif","74":"Daiichi%20Ruby.png","75":"Symboli%20Kris%20S.png","76":"Mejiro%20Ardan%20(Ballroom)%20%2B%20Sakura%20Chiyono%20O%20(Ballroom).png","77":"Sakura%20Laurel.png","78":"Neo%20Universe.png","79":"Matikanetannhauser%20(Sports%20Festival)%20%2B%20Sakura%20Bakushin%20O%20(Sports%20Festival).png","80":"Hishi%20Miracle.png","81":"Tanino%20Gimlet.png","82":"Hishi%20Amazon%20(Wedding)%20%2B%20Nishino%20Flower%20(Wedding).png","83":"Taiki%20Shuttle%20(Camping)%20%2B%20Yamanin%20Zephyr.png","84":"Marvelous%20Sunday.png","85":"Bamboo%20Memory%20(Summer%20Trip)%20%2B%20Tosen%20Jordan%20(Summer%20Trip).png","86":"Katsuragi%20Ace.png","87":"Sirius_Symboli.png","88":"Agnes%20Tachyon%20(Summer)%20%2B%20Silence%20Suzuka%20%20(Summer).png","89":"Narita%20Top%20Road.png","90":"Gold%20Ship%20(Project%20L_Arc).png","91":"Satono%20Diamond%20(Project%20L_Arc).png","92":"K.S.Miracle.png","93":"Air%20Shakur%20(Halloween)%20%2B%20Symboli%20Kris%20S%20(Halloween).png","94":"Mejiro%20Ramonu.png","95":"Kawakami%20Princess%20(Festival)%20%2B%20Tokai%20Teio%20(Festival).png","96":"Mejiro%20McQueenSupport.png","97":"Tap%20Dance%20City.png","98":"Mejiro%20Palmer%20(Christmas)%20%2B%20Mejiro%20Bright%20(Christmas).png","99":"Cheval%20Grand.png","100":"Kitasan%20Black%20(Anime%20Collab).png","101":"Vivlos_OTvpunk.png","102":"Yukino%20Bijin%20(Valentine)%20%2B%20Manhattan%20Cafe%20(Valentine).png","103":"Duramente%20%2B%20Ikuno%20Dictus.png","104":"Rhein%20Kraft.png","105":"Daiichi%20Ruby%20(Ballroom)%20%2B%20Daitaku%20Helios%20(Ballroom).png","106":"Winning%20Ticket%20(U.A.F.).png","107":"Super%20Creek%20(Warfare)%20%2B%20Yaeno%20Muteki%20(Warfare).png","108":"Agnes%20Tachyon%20(Alt%20Version).png","109":"King%20Halo%20(Wedding)%20%2B%20Sweep%20Tosho%20(Wedding).png","110":"Dream%20Journey.png","111":"Rice%20Shower%20(Great%20Food%20Festival).png","112":"Eishin%20Flash%20(Summer%20Trip)%20%2B%20Hokko%20Tarumae%20(Summer%20Trip).png","113":"Fine%20Motionsupport.png","114":"Gentildonna.png","115":"Neo%20Universe%20(Autumn)%20%2B%20Zenno%20Rob%20Roy%20(Autumn).png","116":"Cesario.png","117":"Seeking%20the%20Pearl%20(Halloween)%20%2B%20Mayano%20Top%20Gun%20(Halloween).png","118":"Biwa%20Hayahide%20(Mecha).png","119":"Narita%20Taishin%20(Mecha).png","120":"Narita%20Top%20Road%20(Christmas)%20%2B%20Admire%20Vega%20(Christmas).png","121":"Win%20Variation.png","122":"Katsuragi%20Ace%20(New%20Year)%20%2B%20Mr.%20C.B.%20(New%20Year).png","123":"Maruzensky%20(New%20Year).png","124":"Valentine.png","125":"Orfevre.png","126":"Gran%20Alegria.png","127":"Ballroom.png","128":"Sirius%20Symboli.png","129":"Parade.png","130":"Verxina.png","131":"Wedding2025.png","132":"Gold%20City%20Island.png","133":"Ines%20Fujin%20Island.png","134":"Summer%20Trip%202025.png","135":"Still%20in%20Love.png","136":"Alt%202025.png","137":"Espoir%20City.png","138":"Halloween%202025.png","139":"Tosen%20Jordan%20Halloween.png","140":"Jungle%20Pocket.png","141":"Transcend%20Onsen.png","142":"Wonder%20Acute%20Onsen.png","143":"Dreamy%20Journey.png","144":"Oguri%20Capped.png","145":"New%20Year%2020025.png","146":"Bubble%20Gum%20Fellow.png","147":"Sounds%20of%20Earth.png","148":"Almond_Eye.png","150":"HXrkqiQbEAEaoxu.jfif","152":"Copano%20Rickey%20(Rerun)%20%2B%20Hokko%20Tarumae%20(Rerun).png","153":"Gatcha%20Pickup1.png","154":"Satono%20Crown.png","155":"Nice%20Nature%20(New%20Year).png","156":"Biko%20Pegasus.png","157":"Transcend.png","158":"Sounds%20of%20Earth.png","160":"North%20Flight.png","161":"Jungle%20Pocket.png","162":"Calstone%20Light%20O.png","163":"Durandal.png","164":"Bubble%20Gum%20Fellow.png","165":"Air%20Messiah.png","166":"Grass%20Wonder%20(New%20Year).png","167":"Furioso.png","168":"Tsu%20Tsu.png","169":"No%20Reason.png","170":"Fenomeno.png","171":"Gal_Week.png","172":"Loves%20Only%20You.png","173":"Chrono%20Genesis.png","174":"Fusaichi%20Pandora.png","175":"Vivlos.png","176":"Believe.png","177":"Danstu%20Flame.png","178":"Buena%20Vista.png","179":"Stay%20Gold.png","180":"Gentildonna.png","181":"Orfevre.png","182":"Kiseki.png","183":"Royce_Royce.png","184":"Loves_Only_You.png","185":"Victoria_Pisa.png","186":"Sakura_North_Flight_Ballroom.png","187":"Lucky_Lilac.png","188":"Admire_Groove.png","189":"Golden_Week_2026.png","190":"Golden_Gold_Week_2026.png","191":"Daring_Heart.png","192":"Red_Desire.png","193":"Wedding_2026.png","194":"Curren_Bo.png","195":"Narita_Tra.png","196":"Finemo_Tra.png","197":"Rulership.jpg","198":"Summer_1_2026.jpg","199":"Summer_2_2026.jpg","200":"Epiphaneia.jpg","201":"Feno_Shinko.png","203":"Pha.png","204":"Rose_Kingdom.png","205":"HTWjy-1aUAAtL8R.jfif","206":"HUZgXsRbsAAep7j.jfif","208":"HVcc_lRa8AAPj6j.jfif","209":"HWps0zFasAABJc7.jfif","210":"HWZOuOVbMAAMZyI.jfif","211":"HXJ4t6MbsAAcI1b.jfif","213":"HYI-F_AagAAgrM2.jfif","214":"HYS9CgSaAAAQ5wS.jfif"},"U":{"100101":"Special-Week","100102":"Special-Week-Summer","100201":"Silence-Suzuka","100202":"Silence-Suzuka-Summer","100301":"Tokai-Teio","100302":"Tokai-Teio-Anime-Collab","100303":"Tokai-Teio-Festival","100401":"Maruzensky","100402":"Maruzensky-Summer","100403":"Maruzensky-New-Year","100501":"Fuji-Kiseki","100502":"Fuji-Kiseki-Ballroom","100503":"Fuji-Kiseki-Cheerleader","100601":"Oguri-Cap","100602":"Oguri-Cap-Christmas","100603":"Oguri-Cap-Anime-Collab","100701":"Gold-Ship","100702":"Gold-Ship-Summer","100703":"Gold-Ship-Project-LArc","100801":"Vodka","100802":"Vodka-Christmas","100901":"Daiwa-Scarlet","100902":"Daiwa-Scarlet-Christmas","100903":"Daiwa-Scarlet-Shuntaisai_kRA7IRN|Daiwa-Scarlet-Shuntaisai_VOEwmB7","101001":"Taiki-Shuttle","101002":"Taiki-Shuttle-Camping","101003":"Taiki-Shuttle-Valentine","101101":"Grass-Wonder","101102":"Grass-Wonder-Fantasy","101103":"Grass-Wonder-New-Year","101201":"Hishi-Amazon","101202":"Hishi-Amazon-Wedding","101301":"Mejiro-McQueen","101302":"Mejiro-McQueen-Anime-Collab","101303":"Mejiro-McQueen-Summer","101401":"El-Condor-Pasa","101402":"El-Condor-Pasa-Fantasy","101501":"TM-Opera-O","101502":"TM-Opera-O-New-Year","101601":"Narita-Brian","101602":"Narita-Brian-BLAZE","101701":"Symboli-Rudolf","101702":"Symboli-Rudolf-Festival","101703":"Symboli-Rudolf-Halloween","101801":"Air-Groove","101802":"Air-Groove-Wedding","101803":"Air-Groove-Halloween","101901":"Agnes-Digital","101902":"Agnes-Digital-Halloween","102001":"Seiun-Sky","102002":"Seiun-Sky-Ballroom","102003":"Seiun-Sky-Summer","102101":"Tamamo-Cross","102102":"Tamamo-Cross-Festival","102201":"Fine-Motion","102202":"Fine-Motion-Wedding","102203":"Fine-Motion-Tracen-ken","102301":"Biwa-Hayahide","102302":"Biwa-Hayahide-Christmas","102303":"Biwa-Hayahide-Mecha","102401":"Mayano-Top-Gun","102402":"Mayano-Top-Gun-Wedding","102403":"Mayano-Top-Gun-Halloween","102501":"Manhattan-Cafe","102502":"Manhattan-Cafe-Valentine","102503":"Manhattan-Cafe-Wedding","102601":"Mihono-Bourbon","102602":"Mihono-Bourbon-Valentine","102701":"Mejiro-Ryan","102702":"Mejiro-Ryan-Valentine","102801":"Hishi-Akebono","102802":"Hishi-Akebono-Halloween","102901":"Yukino-Bijin","102902":"Yukino-Bijin-Valentine","102903":"Yukino-Bijin-Shuntaisai","103001":"Rice-Shower","103002":"Rice-Shower-Halloween","103003":"Rice-Shower-Great-Food-Festival","103101":"Ines-Fujin","103102":"Ines-Fujin-Valentine","103103":"Ines-Fujin-Deserted-Island","103201":"Agnes-Tachyon","103202":"Agnes-Tachyon-Summer","103203":"Agnes-Tachyon-Alt-Version","103301":"Admire-Vega","103302":"Admire-Vega-Christmas","103401":"Inari-One","103402":"Inari-One-Festival","103501":"Winning-Ticket","103502":"Winning-Ticket-Steampunk","103503":"Winning-Ticket-U.A.F","103601":"Air-Shakur","103602":"Air-Shakur-Halloween","103701":"Eishin-Flash","103702":"Eishin-Flash-Valentine","103703":"Eishin-Flash-Summer-Trip","103801":"Curren-Chan","103802":"Curren-Chan-Wedding","103901":"Kawakami-Princess","103902":"Kawakami-Princess-Festival","104001":"Gold-City","104002":"Gold-City-Festival","104003":"Gold-City-Deserted-Island","104101":"Sakura-Bakushin-O","104102":"Sakura-Bakushin-O-Sports-Festival","104103":"Sakura-Bakushin-O-Ballroom","104201":"Seeking-the-Pearl","104202":"Seeking-the-Pearl-Halloween","104301":"Shinko-Windy","104302":"Shinko-Windy-5.5th-Anni","104401":"Sweep-Tosho","104402":"Sweep-Tosho-Wedding","104501":"Super-Creek","104502":"Super-Creek-Halloween","104503":"Super-Creek-Warfare","104601":"Smart-Falcon","104602":"Smart-Falcon-Grand-Concert","104603":"Smart-Falcon-Parade","104701":"Zenno-Rob-Roy","104702":"Zenno-Rob-Roy-Autumn","104801":"Tosen-Jordan","104802":"Tosen-Jordan-Summer-Trip","104803":"Tosen-Jordan-Halloween","104901":"Nakayama-Festa","104902":"Nakayama-Festa-Christmas","105001":"Narita-Taishin","105002":"Narita-Taishin-Steampunk","105003":"Narita-Taishin-Mecha","105101":"Nishino-Flower","105102":"Nishino-Flower-Wedding","105201":"Haru-Urara","105202":"Haru-Urara-New-Year","105301":"Bamboo-Memory","105302":"Bamboo-Memory-Summer-Trip","105401":"Biko-Pegasus","105501":"Marvelous-Sunday","105502":"Marvelous-Sunday-Halloween","105601":"Matikanefukukitaru","105602":"Matikanefukukitaru-Full-Armor","105701":"Mr.-C.B","105702":"Mr.-C.B.-New-Year","105801":"Meisho-Doto","105802":"Meisho-Doto-Halloween","105901":"Mejiro-Dober","105902":"Mejiro-Dober-Camping","106001":"Nice-Nature","106002":"Nice-Nature-Cheerleader","106003":"Nice-Nature-New-Year","106101":"King-Halo","106102":"King-Halo-Cheerleader","106103":"King-Halo-Wedding","106201":"Matikanetannhauser","106202":"Matikanetannhauser-Sports-Festival","106301":"Ikuno-Dictus","106302":"Ikuno-Dictus-New-Year","106401":"Mejiro-Palmer","106402":"Mejiro-Palmer-Christmas","106501":"Daitaku-Helios","106502":"Daitaku-Helios-Ballroom","106601":"Twin-Turbo","106701":"Satono-Diamond","106702":"Satono-Diamond-New-Year","106703":"Satono-Diamond-Project-LArc","106801":"Kitasan-Black","106802":"Kitasan-Black-New-Year","106803":"Kitasan-Black-Anime-Collab","106901":"Sakura-Chiyono-O","106902":"Sakura-Chiyono-O-Ballroom","107001":"Sirius-Symboli","107002":"Sirius-Symboli-The-Twinkle-Legends","107101":"Mejiro-Ardan","107102":"Mejiro-Ardan-Ballroom","107201":"Yaeno-Muteki","107202":"Yaeno-Muteki-Warfare","107301":"Tsurumaru-Tsuyoshi","107401":"Mejiro-Bright","107402":"Mejiro-Bright-Christmas","107403":"Mejiro-Bright-Summer","107501":"%E3%83%87%E3%82%A2%E3%83%AA%E3%83%B3%E3%82%B0%E3%82%BF%E3%82%AF%E3%83%88","107601":"Sakura-Laurel","107602":"Sakura-Laurel-New-Year","107701":"Narita-Top-Road","107702":"Narita-Top-Road-Christmas","107703":"Narita-Top-Road-Tracen-ken","107801":"Yamanin-Zephyr","107802":"Yamanin-Zephyr-Valentine","107901":"Furioso","108001":"Transcend","108002":"Transcend-Onsen","108101":"Espoir-City","108201":"North-Flight","108202":"North-Flight-Ballroom","108301":"Symboli-Kris-S","108302":"Symboli-Kris-S-Halloween","108401":"Tanino-Gimlet","108402":"Tanino-Gimlet-Ballroom","108501":"Daiichi-Ruby","108502":"Daiichi-Ruby-Ballroom","108601":"Mejiro-Ramonu","108602":"Mejiro-Ramonu-Wedding","108701":"Aston-Machan","108702":"Aston-Machan-Valentine","108801":"Satono-Crown","108802":"Satono-Crown-Summer","108901":"Cheval-Grand","108902":"Cheval-Grand-Summer","109001":"Verxina","109101":"Vivlos","109102":"Vivlos-Summer","109201":"Dantsu-Flame","109301":"K.S.Miracle","109302":"K.S.Miracle-Autumn","109401":"Jungle-Pocket","109402":"Jungle-Pocket-Cheerleader","109501":"Believe","109601":"No-Reason","109701":"Still-in-Love","109801":"Copano-Rickey","109802":"Copano-Rickey-Parade","109901":"Hokko-Tarumae","109902":"Hokko-Tarumae-Summer-Trip","110001":"Wonder-Acute","110002":"Wonder-Acute-Onsen","110201":"Sounds-of-Earth","110202":"Sounds-of-Earth-Valentine","110301":"Royce-and-Royce","110401":"Katsuragi-Ace","110402":"Katsuragi-Ace-New-Year","110501":"Neo-Universe","110502":"Neo-Universe-Autumn","110601":"Hishi-Miracle","110602":"Hishi-Miracle-Autumn","110701":"Tap-Dance-City","110702":"Tap-Dance-City-Ballroom","110801":"Duramente","110802":"Duramente-Halloween","110901":"Rhein-Kraft","111001":"Cesario","111002":"Cesario-Wedding","111101":"Air-Messiah","111102":"Air-Messiah-Christmas_1|Air-Messiah-Christmas","111201":"Daring-Heart","111301":"Fusaichi-Pandora","111302":"Fusaichi-Pandora-Summer","111401":"Buena-Vista","111501":"Orfevre","111601":"Gentildonna","111602":"Gentildonna-Wedding","111701":"Win-Variation","111801":"Admire-Groove","111901":"Dream-Journey","111902":"Dream-Journey-Christmas","112001":"Calstone-Light-O","112101":"Durandal","112102":"Durandal-Christmas_1|Durandal-Christmas","112401":"Bubble-Gum-Fellow","112402":"Bubble-Gum-Fellow-New-Year","112701":"Fenomeno","112702":"Fenomeno-5.5th-Anni","112901":"Almond-Eye","113001":"Lucky-Lilac","113101":"Gran-Alegria","113201":"Loves-Only-You","113202":"Loves-Only-You-Beyond-Dreams","113301":"Chrono-Genesis","113401":"Curren-Bouquetdor","113501":"Stay-Gold","113601":"Red-Desire","113701":"Kiseki","114101":"Epiphaneia","114301":"Victoire-Pisa","114401":"Rose-Kingdom","114501":"Rulership","114901":"Phalaenopsis"},"S":{"10050":"Sweep-Tosho-spd","10051":"Twin-Turbo-spd","10052":"Daitaku-Helios-pwr","10053":"Ikuno-Dictus-wts","10054":"Mejiro-Palmer-gts","10055":"Kitasan-Black-spd","10056":"Satono-Diamond-stm","10057":"Matikanetannhauser-gts","10058":"Yaeno-Muteki-pwr","10059":"Zenno-Rob-Roy-stm","10060":"Riko-Kashimoto-pls","10061":"Seeking-the-Pearl-gts","10062":"Sakura-Chiyono-O-stm","10063":"Kawakami-Princess-spd","10064":"Hishi-Akebono-gts","10065":"Bamboo-Memory-pwr","10066":"Shinko-Windy-spd","10067":"Nakayama-Festa-stm","10068":"Inari-One-pwr","10069":"Mejiro-Ardan-wts","10070":"Tosen-Jordan-stm","10071":"Sirius-Symboli-gts","10072":"Narita-Brian-spd","10073":"Curren-Chan-wts","10074":"Sasami-Anshinzawa-pls","10075":"Admire-Vega-pwr","10076":"Mejiro-Bright-stm","10077":"Narita-Top-Road-spd","10078":"Mr-C-B-wts","10079":"Daiichi-Ruby-pwr","10080":"K-S-Miracle-gts","10081":"Tsurumaru-Tsuyoshi-gts","10082":"Symboli-Kris-S-stm","10083":"Light-Hello-pls","10084":"Tanino-Gimlet-pwr","10085":"Sakura-Laurel-stm","10086":"Yamanin-Zephyr-gts","10087":"Aston-Machan-spd","10088":"Mejiro-Ramonu-wts","10089":"Jungle-Pocket-spd","10090":"Hokko-Tarumae-stm","10091":"Katsuragi-Ace-spd","10092":"Copano-Rickey-gts","10093":"Wonder-Acute-pwr","10094":"Mei-Satake-pls","10095":"Tap-Dance-City-gts","10096":"Still-in-Love-spd","10097":"Verxina-gts","10098":"Sounds-of-Earth-stm","10099":"Vivlos-gts","10100":"Royce-and-Royce-pwr","10101":"Duramente-spd","10102":"North-Flight-wts","10103":"Orfevre-gts","10104":"Ryoka-Tsurugi-pls","10105":"Cheval-Grand-stm","10106":"Neo-Universe-wts","10107":"Hishi-Miracle-stm","10108":"Dantsu-Flame-wts","10109":"Yayoi-Akikawa-pls","10110":"Espoir-City-pwr","10111":"Bubble-Gum-Fellow-spd","10113":"Gentildonna-spd","10114":"Rhein-Kraft-gts","10115":"Cesario-wts","10116":"Blast-Onepiece-gts","10117":"No-Reason-gts","10118":"Buena-Vista-gts","10119":"Dream-Journey-spd","10120":"Daring-Tact-wts","10121":"Daring-Heart-pwr","10122":"Almond-Eye-spd","10123":"Lucky-Lilac-wts","10124":"Gran-Alegria-pwr","10125":"Transcend-gts","10126":"Curren-Bouquetd-or-stm","10127":"Air-Messiah-wts","10128":"Tucker-Bryne-pls","10129":"Fusaichi-Pandora-spd","10131":"Win-Variation-wts","10132":"Stay-Gold-gts","10133":"Admire-Groove-spd","10134":"Chrono-Genesis-wts","10135":"Calstone-Light-O-spd","10136":"Durandal-wts","10137":"Sakura-Chitose-O-spd","10138":"Kiyoko-Hoshina-pls","10139":"Fenomeno-stm","10140":"Forever-Young-wts","10141":"Casino-Drive-pls","10142":"Red-Desire-gts","10143":"Victoire-Pisa-spd","10144":"Marche-Lorraine-spd","10145":"Kiseki-stm","10146":"Efforia-spd","10147":"Rulership-stm","10148":"Samson-Big-gts","10149":"Azuma-pls","10150":"Believe-Speed_1.png","20022":"Tamamo-Cross-gts","20023":"Sweep-Tosho-spd","20024":"Daitaku-Helios-pwr","20025":"Ikuno-Dictus-wts","20027":"Nishino-Flower-pwr","20028":"Zenno-Rob-Roy-stm","20029":"Seeking-the-Pearl-gts","20030":"Ines-Fujin-wts","20031":"Shinko-Windy-spd","20032":"Inari-One-pwr","20033":"El-Condor-Pasa-spd","20034":"Mejiro-Ardan-wts","20035":"Tosen-Jordan-stm","20036":"Mejiro-Palmer-stm","20037":"Fine-Motion-pwr","20038":"Sirius-Symboli-gts","20039":"Vodka-spd","20040":"Mejiro-Ryan-stm","20041":"Admire-Vega-gts","20042":"Sakura-Bakushin-O-pwr","20044":"Curren-Chan-spd","20046":"Sweep-Tosho-wts","20047":"Tokai-Teio-stm","20048":"Oguri-Cap-gts","20049":"Gold-City-wts","20050":"Seiun-Sky-wts","20051":"K-S-Miracle-gts","20052":"Tsurumaru-Tsuyoshi-gts","20053":"Narita-Top-Road-pwr","20054":"T-M-Opera-O-stm","20055":"Aston-Machan-spd","20056":"Jungle-Pocket-spd","20057":"Mejiro-Dober-gts","20058":"Symboli-Rudolf-stm","20059":"Agnes-Tachyon-pwr","20060":"Hishi-Akebono-pwr","20061":"Gold-Ship-stm","20062":"Maruzensky-wts","20063":"Silence-Suzuka-spd","20064":"Copano-Rickey-gts","20065":"Grass-Wonder-pwr","20066":"Kitasan-Black-stm","20067":"Taiki-Shuttle-wts","20068":"Nice-Nature-stm","20069":"Matikanetannhauser-spd","20070":"Verxina-gts","20071":"Royce-and-Royce-pwr","20072":"Tanino-Gimlet-wts","20073":"Tosen-Jordan-spd","20074":"Yaeno-Muteki-stm","20075":"Tap-Dance-City-gts","20076":"Air-Shakur-pwr","20077":"Dantsu-Flame-wts","20078":"Matikanefukukitaru-spd","20079":"Marvelous-Sunday-gts","20080":"Sakura-Laurel-wts","20081":"North-Flight-pwr","20082":"Bubble-Gum-Fellow-spd","20083":"Mejiro-Ramonu-stm","20084":"Lucky-Lilac-wts","20085":"Mejiro-McQueen-gts","20086":"Rice-Shower-spd","20087":"Daring-Heart-pwr","20088":"Curren-Bouquetd-or-stm","20089":"Kawakami-Princess-gts","20090":"Biko-Pegasus-wts","20091":"Sakura-Chitose-O-spd","20092":"Hokko-Tarumae-pwr","20093":"Mejiro-Dober-spd","20094":"Satono-Diamond-stm","20095":"Red-Desire-gts","20096":"Taiki-Shuttle-gts","20097":"Super-Creek-pwr","20098":"Hishi-Amazon-wts","20099":"Mejiro-Ardan-stm","20100":"Calstone-Light-O-spd","20101":"Zenno-Rob-Roy-gts","20102":"Support-20102-Power.png","30001":"Special-Week-gts","30002":"Silence-Suzuka-spd","30003":"Tokai-Teio-spd","30004":"Gold-Ship-stm","30005":"Vodka-pwr","30006":"Grass-Wonder-gts","30007":"El-Condor-Pasa-pwr","30008":"Seiun-Sky-stm","30009":"Tamamo-Cross-stm","30010":"Fine-Motion-wts","30011":"Ines-Fujin-gts","30012":"Winning-Ticket-gts","30013":"Air-Shakur-wts","30014":"Gold-City-spd","30015":"Sakura-Bakushin-O-spd","30016":"Super-Creek-stm","30017":"Smart-Falcon-pwr","30018":"Nishino-Flower-spd","30020":"Biko-Pegasus-spd","30021":"Tazuna-Hayakawa-pls","30024":"Oguri-Cap-pwr","30026":"Twin-Turbo-spd","30027":"Mejiro-Palmer-gts","30028":"Kitasan-Black-spd","30029":"Satono-Diamond-stm","30031":"Yukino-Bijin-wts","30032":"Yaeno-Muteki-pwr","30034":"Rice-Shower-pwr","30036":"Riko-Kashimoto-pls","30037":"Symboli-Rudolf-gts","30038":"Sakura-Chiyono-O-stm","30039":"Kawakami-Princess-spd","30040":"Hishi-Akebono-gts","30042":"Bamboo-Memory-pwr","30043":"Nakayama-Festa-stm","30045":"Sweep-Tosho-spd","30046":"Winning-Ticket-stm","30048":"Mejiro-Ryan-gts","30052":"Light-Hello-pls","30053":"Taiki-Shuttle-spd","30054":"Nice-Nature-wts","30055":"Seiun-Sky-wts","30056":"King-Halo-pwr","30063":"Ikuno-Dictus-gts","30064":"Tamamo-Cross-pwr","30065":"Zenno-Rob-Roy-spd","30067":"Heirs-to-the-Throne-grp","30068":"Curren-Chan-wts","30069":"Narita-Brian-stm","30071":"Daitaku-Helios-pwr","30072":"Mayano-Top-Gun-spd","30073":"Narita-Taishin-wts","30075":"Manhattan-Cafe-stm","30077":"Admire-Vega-pwr","30078":"Matikanefukukitaru-spd","30080":"Sasami-Anshinzawa-pls","30082":"Nishino-Flower-wts","30083":"Sakura-Bakushin-O-gts","30085":"Agnes-Digital-pwr","30086":"Narita-Top-Road-spd","30089":"Marvelous-Sunday-gts","30090":"Symboli-Rudolf-stm","30091":"Sirius-Symboli-wts","30093":"Daiwa-Scarlet-pwr","30094":"Bamboo-Memory-gts","30095":"Seeking-the-Pearl-spd","30097":"Mr-C-B-wts","30098":"Haru-Urara-pwr","30099":"Ikuno-Dictus-stm","30101":"Agnes-Tachyon-spd","30102":"El-Condor-Pasa-gts","30103":"Matikanetannhauser-wts","30106":"Air-Groove-pwr","30107":"Maruzensky-spd","30108":"Nakayama-Festa-wts","30110":"Manhattan-Cafe-stm","30111":"Tokai-Teio-wts","30112":"Twin-Turbo-gts","30114":"Daiichi-Ruby-pwr","30115":"Mejiro-Palmer-stm","30116":"Daitaku-Helios-spd","30118":"Symboli-Kris-S-stm","30120":"Yaeno-Muteki-gts","30122":"Eishin-Flash-spd","30123":"Narita-Brian-pwr","30124":"Air-Groove-wts","30126":"Yamanin-Zephyr-gts","30127":"Special-Week-stm","30128":"Sweep-Tosho-wts","30130":"K-S-Miracle-gts","30131":"Marvelous-Sunday-spd","30132":"Biko-Pegasus-pwr","30134":"Mejiro-Ramonu-wts","30137":"Ancestors-Guides-grp","30138":"Nice-Nature-pwr","30139":"Mejiro-McQueen-stm","30141":"Mihono-Bourbon-wts","30142":"Sakura-Laurel-stm","30146":"Oguri-Cap-wts","30147":"Jungle-Pocket-spd","30148":"Daiwa-Scarlet-gts","30149":"Aston-Machan-wts","30151":"Mayano-Top-Gun-pwr","30152":"TM-Opera-O-wts","30153":"Gold-City-gts","30154":"Mejiro-Palmer-spd","30156":"Wonder-Acute-pwr","30157":"Manhattan-Cafe-wts","30158":"Jungle-Pocket-gts","30160":"Mei-Satake-pls","30161":"El-Condor-Pasa-spd","30163":"Nakayama-Festa-wts","30164":"Hishi-Amazon-pwr","30165":"Tanino-Gimlet-stm","30166":"Tap-Dance-City-gts","30168":"Gold-Ship-spd","30169":"Tsurumaru-Tsuyoshi-pwr","30170":"King-Halo-gts","30172":"Mejiro-McQueen-wts","30173":"Sounds-of-Earth-stm","30174":"Mejiro-Dober-spd","30175":"Mejiro-Ramonu-pwr","30177":"Vivlos-gts","30178":"Duramente-spd","30179":"Satono-Diamond-wts","30182":"Hokko-Tarumae-stm","30183":"Winning-Ticket-pwr","30184":"Sakura-Bakushin-O-spd","30187":"Orfevre-gts","30188":"Ryoka-Tsurugi-pls","30193":"Cheval-Grand-stm","30195":"K-S-Miracle-pwr","30196":"Yamanin-Zephyr-spd","30198":"Neo-Universe-wts","30199":"Hishi-Miracle-stm","30201":"Narita-Taishin-wts","30202":"Vodka-gts","30204":"Seiun-Sky-pwr","30206":"Vivlos-spd","30207":"Yayoi-Akikawa-pls","30208":"Nishino-Flower-pwr","30209":"Dantsu-Flame-stm","30210":"Smart-Falcon-spd","30211":"Copano-Rickey-wts","30214":"Fine-Motion-gts","30215":"Still-in-Love-spd","30218":"Taiki-Shuttle-wts","30219":"Fuji-Kiseki-gts","30222":"Espoir-City-pwr","30223":"Hishi-Amazon-gts","30224":"Narita-Brian-spd","30226":"Air-Shakur-stm","30227":"Daiwa-Scarlet-wts","30228":"Symboli-Kris-S-pwr","30229":"Agnes-Digital-wts","30230":"Meisho-Doto-spd","30232":"Blast-Onepiece-gts","30233":"Symboli-Rudolf-wts","30234":"Mejiro-Ardan-pwr","30236":"Seeking-the-Pearl-spd","30237":"Curren-Chan-gts","30238":"Ikuno-Dictus-wts","30241":"Embodiment-of-Legends-grp","30242":"Almond-Eye-spd","30244":"Mejiro-Bright-stm","30245":"Vodka-pwr","30246":"Dream-Journey-spd","30248":"Daring-Tact-wts","30249":"Transcend-gts","30250":"Buena-Vista-pwr","30252":"Silence-Suzuka-gts","30253":"Rhein-Kraft-spd","30254":"Daring-Heart-wts","30256":"Tamamo-Cross-pwr","30257":"Tucker-Bryne-pls","30258":"Mejiro-Ryan-stm","30261":"Win-Variation-wts","30262":"Duramente-stm","30264":"Stay-Gold-gts","30265":"Admire-Groove-spd","30267":"Calstone-Light-O-spd","30268":"Durandal-wts","30270":"Daiichi-Ruby-gts","30271":"Fuji-Kiseki-gts","30272":"Eishin-Flash-spd","30274":"Curren-Bouquetd-or-stm","30275":"Tokai-Teio-spd","30276":"Kiyoko-Hoshina-pls","30277":"Mihono-Bourbon-pwr","30278":"Gold-Ship-stm","30279":"Fenomeno-stm","30281":"Inari-One-stm","30282":"Air-Groove-spd","30283":"Fine-Motion-pwr","30285":"King-Halo-gts","30286":"Matikanefukukitaru-spd","30287":"Neo-Universe-pwr","30289":"Forever-Young-wts","30290":"Casino-Drive-pls","30292":"Marche-Lorraine-spd","30293":"Daring-Tact-gts","30294":"Daring-Heart-gts","30296":"Aston-Machan-gts","30297":"Agnes-Digital-pwr","30298":"Tap-Dance-City-spd","30300":"Sakura-Chiyono-O-stm","30301":"Gran-Alegria-pwr","30302":"Satono-Diamond-spd","30304":"Meisho-Doto-stm","30305":"Tazuna-Hayakawa-pls","30306":"Nice-Nature-wts","30307":"Kiseki-stm","30308":"Almond-Eye-gts","30311":"Efforia-spd","30312":"Mr-C-B-spd","30314":"Haru-Urara-pwr","30315":"Biko-Pegasus-gts","30317":"Matikanetannhauser-spd","30319":"Narita-Brian-wts","30320":"Admire-Groove-wts","30322":"Mayano-Top-Gun-pwr","30323":"Azuma-pls","30324":"Support-30324-Stamina.png","30325":"Dantsu-Flame-Guts.png","30326":"Air-Shakur-Speed.png","20026":"Nice-Nature-wts","20043":"Special-Week-pwr","20045":"Smart-Falcon-gts","30022":"Mejiro-McQueen-stm","30023":"Rice-Shower-stm","30025":"Special-Week-spd","30030":"Matikanetannhauser-gts","30033":"Winning-Ticket-pwr","30041":"Mejiro-Dober-wts","30044":"Narita-Brian-spd","30047":"Daiwa-Scarlet-pwr","30057":"Gold-Ship-spd","30062":"Silence-Suzuka-stm","30066":"Mihono-Bourbon-wts","30070":"Yukino-Bijin-gts","30074":"Marvelous-Sunday-pwr","30076":"Silence-Suzuka-spd","30079":"Meisho-Doto-stm","30081":"Team-Sirius-grp","30084":"Tosen-Jordan-spd","30087":"Mejiro-Bright-stm","30088":"Satono-Diamond-wts","30092":"Air-Shakur-spd","30096":"Kawakami-Princess-pwr","30100":"Rice-Shower-wts","30104":"Zenno-Rob-Roy-stm","30105":"Special-Week-gts","30109":"Sakura-Chiyono-O-gts","30113":"Biwa-Hayahide-stm","30117":"Shinko-Windy-gts","30119":"Mejiro-Ardan-spd","30121":"Mihono-Bourbon-spd","30125":"Sakura-Laurel-stm","30129":"Grass-Wonder-pwr","30133":"Hishi-Akebono-wts","30135":"Katsuragi-Ace-spd","30136":"Symboli-Kris-S-gts","30140":"Tokai-Teio-spd","30143":"Ikuno-Dictus-pwr","30150":"Vodka-stm","30155":"Daitaku-Helios-wts","30159":"Air-Groove-spd","30162":"Admire-Vega-stm","30167":"Fine-Motion-spd","30171":"Haru-Urara-pwr","30176":"Mejiro-Ryan-gts","30180":"Carvers-of-History-grp","30181":"Twin-Turbo-stm","30185":"North-Flight-wts","30186":"Gentildonna-spd","30194":"Rhein-Kraft-gts","30197":"Bamboo-Memory-pwr","30200":"No-Reason-gts","30205":"Verxina-spd","30212":"Wonder-Acute-stm","30216":"Buena-Vista-gts","30217":"Cesario-wts","30220":"Symboli-Kris-S-wts","30225":"Matikanefukukitaru-gts","30231":"TM-Opera-O-pwr","30235":"Maruzensky-spd","30239":"Nice-Nature-stm","30243":"Gran-Alegria-pwr","30247":"Symboli-Kris-S-spd","30251":"Espoir-City-gts","30255":"Air-Messiah-wts","30259":"Fusaichi-Pandora-spd","30263":"Vivlos-pwr","30266":"Chrono-Genesis-wts","30269":"Dantsu-Flame-spd","30273":"Tosen-Jordan-pwr","30280":"Orfevre-stm","30284":"Bubble-Gum-Fellow-gts","30288":"Silence-Suzuka-wts","30291":"Victoire-Pisa-spd","30295":"Curren-Bouquetd-or-pwr","30299":"Agnes-Tachyon-gts","30303":"Blast-Onepiece-stm","30309":"Fusaichi-Pandora-wts","30313":"Rulership-stm","30316":"Samson-Big-gts","30321":"Duramente-pwr","30327":"Believe-Speed.png"},"SE":{"Hark Back, Run Forward":["1019-Hark-Back-Run-Forward.webp","30119"],"2nd Aim for the Strongest Team!":["event_kinds/aim_for_the_strongest_team.webp",""],"Illuminate the Heart":["1020-Illuminate-the-Heart.webp","30125"],"Happy New Future! A Sentimental Sunrise":["1021-Happy-New-Future-A-Sentimental-Sunrise.webp","30129"],"3rd Racing Carnival":["event_kinds/racing_carnival.webp",""],"Sweet Memories Teatime":["1022-Sweet-Memories-Teatime.webp","30133"],"2nd Anniversary Celebration Missions Part 1":["anniversary-badge-2.webp",""],"2nd Anniversary Shop Part 1":["tex_campaign_mission_logo_00301__-4588230791663820325.png",""],"2nd Anniversary Celebration Missions, Part 2":["anniversary-302.webp","30136"],"2nd Anniversary Shop Part 2":["anniversary-badge-2.webp",""],"Leap into a New World!":["tex_storyevent_logo_1023__2440238269436145283.png","30135"],"2nd Anniversary Celebration Missions Part 3":["tex_campaign_mission_logo_00303__1240240755107081471.png",""],"2nd Anniversary Shop Part 3":["anniversary-badge-2.webp",""],"Agnes Tachyon Factor Study":["event_kinds/agnes_tachyon.webp",""],"Why Your Blossom Blooms Brightest":["tex_storyevent_logo_1024__-8315151478783912303.png","30140"],"Trainer Aptitude Test":["event_kinds/trainer_skill_test.webp",""],"All According to Plan Spring Dodgeball Deathmatch":["tex_storyevent_logo_1025__-8085859956387523021.png","30143"],"4th Racing Carnival":["event_kinds/racing_carnival.webp",""],"An Eternal Vow to Your Fighting Spirit":["tex_storyevent_logo_1026__-7434385975032453827.png","30150"],"#summer #besties":["tex_storyevent_logo_1027__3518938087748311891.png","30155"],"3rd Aim for the Strongest Team!":["event_kinds/aim_for_the_strongest_team.webp",""],"Summer Sun, Blue Skies":["tex_storyevent_logo_1028__1942690932209562932.png","30159"],"2.5th Anniversary Celebration Missions Part 1":["tex_campaign_mission_logo_00372__-2480844891269442820.png",""],"2.5th Anniversary Celebration Missions, Part 2":["anniversary-373.webp","30162"],"2.5th Anniversary Shop Part 2":["anniversary-badge-2-5.webp",""],"2.5th Anniversary Celebration Missions Part 3":["tex_campaign_mission_logo_00374__5346703321467385181.png",""],"2.5th Anniversary Shop Part 3":["anniversary-badge-2-5.webp",""],"5th Racing Carnival":["event_kinds/racing_carnival.webp",""],"Connecting Farewells":["1029-jp.webp","30167"],"Autumn Rusts, Thoughts Written Down":["1030-jp.webp","30171"],"4th Aim for the Strongest Team!":["event_kinds/aim_for_the_strongest_team.webp",""],"A Gleaming Mejiro Gala":["1031-jp.webp","30176"],"6th Racing Carnival":["event_kinds/racing_carnival.webp",""],"Masters Challenge":["event_kinds/masters_challenge.webp",""],"Watashi Momin Nano":["1032-jp.webp","30180,30181"],"Odense! Nagomi no Koumi-an":["1033-jp.webp","30185"],"3rd Anniversary Shop Part 1":["anniversary-badge-3.webp",""],"3rd Anniversary Celebration Missions, Part 2":["anniversary-632.webp","30186"],"3rd Anniversary Shop Part 2":["anniversary-badge-3.webp",""],"3rd Anniversary Celebration Missions Part 3":["tex_campaign_mission_logo_00633__-5443885774113399104.png",""],"3rd Anniversary Shop Part 3":["anniversary-badge-3.webp",""],"Main Story Act 2, Chapter 1":["","30194"],"5th Aim for the Strongest Team!":["event_kinds/aim_for_the_strongest_team.webp",""],"Rebellion of the Lower Ranks, Soldiers Raise Their Voices":["1035-jp.webp","30200"],"Agnes Tachyon Factor Study Movie Collab":["event_kinds/agnes_tachyon.webp",""],"Dear Me, From the Wave Pearl":["1036-jp.webp","30205"],"Jugend at Sunset on the Shore":["1037-jp.webp","30212"],"6th Aim for the Strongest Team!":["event_kinds/aim_for_the_strongest_team.webp",""],"3.5th Anniversary Shop Part 1":["anniversary-badge-3-5.webp",""],"3.5th Anniversary Celebration Missions, Part 2":["anniversary-676.webp","30216"],"3.5th Anniversary Shop Part 2":["anniversary-badge-3-5.webp",""],"Harvest Moon Admired with You":["1038-jp.webp","30220"],"3.5th Anniversary Celebration Missions Part 3":["tex_campaign_mission_logo_00677__-7173352754923782450.png",""],"3.5th Anniversary Shop Part 3":["anniversary-badge-3-5.webp",""],"Main Story Act 2, Chapter 2":["","30217"],"Slapstick Crash!":["1039-jp.webp","30225"],"7th Racing Carnival":["event_kinds/racing_carnival.webp",""],"Let's Sing Together, Stars!":["1040-jp.webp","30231"],"7th Aim for the Strongest Team!":["event_kinds/aim_for_the_strongest_team.webp",""],"Garyu Summons the Dawn Breeze":["1041-jp.webp","30235"],"Melty♡ for U":["1042-jp.webp","30239"]}};/* Đọc file Oishi_Main.xlsx (JSZip) và dựng mô hình dữ liệu M: banner, pull, số dư carat, CM, bộ sưu tập.
   Cũng chứa các hàm định dạng dùng chung: esc, N (số), dd/dm/dmy (ngày Excel), T (dịch). */
'use strict';

var LANG = 'vi';
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var GT = 'https://gametora.com/images/umamusume/';
/* Loại thẻ Support bị nguồn banner ghi sai (14/12/2026: Progenitors & Guides là Group, không phải Pal) */
var SP_TYPE_FIX = { 30137: 'Group' };
var idb = {
  db: function () {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('oishi-dash', 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore('kv');
      };
      r.onsuccess = function () {
        ok(r.result);
      };
      r.onerror = function () {
        no(r.error);
      };
    });
  },
  set: async function (k, v) {
    var d = await this.db();
    return new Promise(function (ok) {
      var t = d.transaction('kv', 'readwrite');
      t.objectStore('kv').put(v, k);
      t.oncomplete = ok;
    });
  },
  get: async function (k) {
    var d = await this.db();
    return new Promise(function (ok) {
      var r = d.transaction('kv').objectStore('kv').get(k);
      r.onsuccess = function () {
        ok(r.result);
      };
      r.onerror = function () {
        ok(null);
      };
    });
  },
};
var FSA = 'showOpenFilePicker' in window;
var GTB = null;
function T(k, o) {
  var s = LANG == 'en' && EN[k] != null ? EN[k] : k;
  if (o) for (var x in o) s = s.split('{' + x + '}').join(o[x]);
  return s;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
function N(x) {
  return x == null || isNaN(x) ? '—' : Math.round(x).toLocaleString('en-US');
}
function calcToday() {
  var n = new Date();
  return Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5) + 25569;
}
function dd(v) {
  var d = new Date(Math.round((v - 25569) * 864e5));
  return d;
}
/* Một kiểu ngày cho toàn bộ: tiếng Anh "Dec 15" / "Dec 15, 2026", tiếng Việt "15/12" / "15/12/2026" */
var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dm(v) {
  if (v == null) return '—';
  var d = dd(v);
  if (LANG != 'vi') return MON3[d.getUTCMonth()] + ' ' + d.getUTCDate();
  return ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2);
}
function dmy(v) {
  if (v == null) return '—';
  var d = dd(v);
  if (LANG != 'vi') return dm(v) + ', ' + d.getUTCFullYear();
  return dm(v) + '/' + d.getUTCFullYear();
}
function wd(v) {
  var d = dd(v).getUTCDay();
  return LANG == 'en'
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]
    : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d];
}
function monthLabel(v) {
  var d = dd(v);
  return T('Tháng {m}/{y}', { m: d.getUTCMonth() + 1, y: d.getUTCFullYear(), M: MON[d.getUTCMonth()] });
}
function num(v) {
  return typeof v === 'number' && isFinite(v) ? v : null;
}
function range(a, b) {
  return '<span class="nw"><b>' + dm(a) + '</b> → ' + dm(b) + '</span>';
}
async function readWorkbook(buf) {
  const zip = await JSZip.loadAsync(buf),
    dp = new DOMParser();
  const xml = async (p) => {
    const f = zip.file(p);
    return f ? dp.parseFromString(await f.async('string'), 'application/xml') : null;
  };
  const join = (base, t) => {
    if (t.startsWith('/')) return t.slice(1);
    const p = base.split('/');
    p.pop();
    for (const s of t.split('/')) {
      if (s === '..') p.pop();
      else if (s !== '.') p.push(s);
    }
    return p.join('/');
  };
  const rels = async (path) => {
    const d = await xml(path.replace(/([^/]+)$/, '_rels/$1.rels'));
    const m = {};
    if (d)
      for (const r of d.getElementsByTagName('Relationship'))
        m[r.getAttribute('Id')] = join(path, r.getAttribute('Target'));
    return m;
  };
  const wb = await xml('xl/workbook.xml'),
    wr = await rels('xl/workbook.xml');
  const sst = [];
  const ss = await xml('xl/sharedStrings.xml');
  if (ss)
    for (const si of ss.getElementsByTagName('si')) {
      let s = '';
      for (const t of si.getElementsByTagName('t')) s += t.textContent;
      sst.push(s);
    }
  const sheets = {},
    tables = {};
  for (const s of wb.getElementsByTagName('sheet')) {
    const path = wr[s.getAttribute('r:id')];
    if (!path) continue;
    const name = s.getAttribute('name');
    sheets[name] = { path, cells: null };
    for (const t of Object.values(await rels(path))) {
      if (!/tables\/table\d+\.xml$/.test(t)) continue;
      const r = (await xml(t)).documentElement;
      tables[r.getAttribute('displayName') || r.getAttribute('name')] = {
        sheet: name,
        ref: r.getAttribute('ref'),
        cols: [...r.getElementsByTagName('tableColumn')].map((c) => c.getAttribute('name')),
      };
    }
  }
  const load = async (name) => {
    const sh = sheets[name];
    if (!sh) return null;
    if (sh.cells) return sh.cells;
    const d = await xml(sh.path),
      cells = new Map();
    for (const c of d.getElementsByTagName('c')) {
      const t = c.getAttribute('t'),
        v = c.getElementsByTagName('v')[0];
      let val = null;
      if (t === 's') val = v ? sst[+v.textContent] : null;
      else if (t === 'str') val = v ? v.textContent : '';
      else if (t === 'inlineStr') {
        val = '';
        for (const x of c.getElementsByTagName('t')) val += x.textContent;
      } else if (t === 'b') val = v ? v.textContent === '1' : null;
      else if (t !== 'e' && v) val = parseFloat(v.textContent);
      cells.set(c.getAttribute('r'), val);
    }
    return (sh.cells = cells);
  };
  const cn = (s) => {
    let n = 0;
    for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64;
    return n;
  };
  const cs = (n) => {
    let s = '';
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  };
  return {
    has: (n) => !!tables[n],
    async table(n) {
      const t = tables[n];
      if (!t) return null;
      const cells = await load(t.sheet),
        [a, b] = t.ref.split(':');
      const c1 = cn(a.match(/[A-Z]+/)[0]),
        r1 = +a.match(/\d+/)[0],
        r2 = +b.match(/\d+/)[0],
        out = [];
      for (let r = r1 + 1; r <= r2; r++) {
        const o = {};
        t.cols.forEach((k, i) => (o[k] = cells.get(cs(c1 + i) + r) ?? null));
        out.push(o);
      }
      return out;
    },
    async cell(s, ref) {
      const c = await load(s);
      return c ? (c.get(ref) ?? null) : null;
    },
    cols(n) {
      return tables[n] ? tables[n].cols.slice() : null;
    },
  };
}
async function extract(wb) {
  /* Oishi_Main v3 (cột tiếng Anh): đổi về dạng cũ để phần còn lại của dashboard không phải sửa */
  if (wb.has('tinhDay')) return extractV3(wb);
  var names = [
    'tblSoCarat',
    'tblNhatKySoDu',
    'tblBanner',
    'tblBannerThe',
    'tblUma',
    'tblSupport',
    'tblCompUma',
    'tblThang',
    'tblCM',
    'tblLoH',
    'tblNhatKy',
    'tblEvent',
    'tblCotMoc',
    'tblChangelog',
    'tblSelector',
    'tblDoiHinh',
    'tblHangSo',
  ];
  var out = {};
  out.ranks = {
    CM: await wb.cell('Input', 'B12'),
    LoH: await wb.cell('Input', 'B13'),
    Club: await wb.cell('Input', 'B14'),
    TT: await wb.cell('Input', 'B15'),
  };
  /* danh sách hạng cho ô nhập CM/LoH (sheet Bảng thưởng, cột AG/AH) */
  out.rankList = { CM: [], LoH: [] };
  for (var q = 5; q <= 15; q++) {
    var a1 = await wb.cell('Bảng thưởng', 'AG' + q),
      a2 = await wb.cell('Bảng thưởng', 'AH' + q);
    if (a1 != null && a1 !== '') out.rankList.CM.push(String(a1));
    if (a2 != null && a2 !== '' && a2 != 'None') out.rankList.LoH.push(String(a2));
  }
  out.schema = {};
  for (var i = 0; i < names.length; i++) {
    out[names[i]] = (await wb.table(names[i])) || [];
    out.schema[names[i]] = wb.cols(names[i]);
  }
  /* hằng số dùng chung với Excel (sheet Hằng số, tblHangSo: Tên | Giá trị); thiếu thì web dùng số mặc định */
  out.hang = {};
  out.tblHangSo.forEach(function (r) {
    var v = num(r['Giá trị']);
    if (r['Tên'] && v != null) out.hang[String(r['Tên']).trim()] = v;
  });
  var pity = num(await wb.cell('Input', 'B19'));
  if (pity > 0) out.hang.LuotPity = pity;
  var ck = [];
  for (var r = 5; r <= 40; r++) {
    var a = await wb.cell('Kiểm tra', 'A' + r);
    if (a == null || a === '') break;
    if (/^Tổng số/.test(String(a))) {
      out.ckTot = { row: r, v: await wb.cell('Kiểm tra', 'C' + r) };
      break;
    }
    ck.push([
      a,
      await wb.cell('Kiểm tra', 'B' + r),
      await wb.cell('Kiểm tra', 'C' + r),
      await wb.cell('Kiểm tra', 'D' + r),
      r,
    ]);
  }
  out.checks = ck;
  return out;
}
function build(D) {
  var m = {};
  var S = D.tblSoCarat
    .filter(function (r) {
      return num(r['Ngày']) != null;
    })
    .map(function (r) {
      return { d: r['Ngày'], thu: num(r['Tổng thu']) || 0, chi: num(r['Chi (carat)']) || 0, bal: num(r['Số dư']) };
    });
  m.S = S;
  var ti = -1;
  S.forEach(function (r, i) {
    if (r.d <= TODAY) ti = i;
  });
  m.today = ti >= 0 ? S[ti] : S[0];
  var nxt = S.filter(function (r) {
    return r.d > TODAY && r.d <= TODAY + 30;
  });
  m.thu30 = nxt.reduce(function (a, r) {
    return a + r.thu;
  }, 0);
  m.avg30 = nxt.length ? m.thu30 / nxt.length : 0;
  var low = null;
  S.forEach(function (r) {
    if (r.d >= TODAY && r.d <= TODAY + 183 && (low == null || r.bal < low.bal)) low = r;
  });
  m.low = low;
  m.neg =
    S.filter(function (r) {
      return r.d >= TODAY && r.bal < 0;
    })[0] || null;
  var real = D.tblNhatKySoDu.filter(function (r) {
    return num(r['Carat thật']) != null;
  });
  m.real = real.length ? real[real.length - 1] : null;
  function balAt(d) {
    var b = null;
    S.forEach(function (r) {
      if (r.d <= d) b = r;
    });
    return b;
  }
  /* banner */
  var cards = {};
  D.tblBannerThe.forEach(function (r) {
    if (r['Banner ID'] == null) return;
    var k = r['Banner ID'] + String(r['Loại thẻ'])[0];
    (cards[k] = cards[k] || []).push({
      id: num(r['ID']),
      n: r['Tên'],
      pl: r['Phân loại'],
      own: r['Sở hữu'],
      tgt: r['Banner đã chọn Pull'] == 'Pull',
      nr: r['Mới / Rerun'],
    });
  });
  var seen = {},
    B = [];
  D.tblBanner.forEach(function (r) {
    if (r['Banner ID'] == null || r['Loại thẻ'] == null) return;
    var t = String(r['Loại thẻ'])[0],
      k = r['Banner ID'] + t;
    if (seen[k]) return;
    seen[k] = 1;
    B.push({
      k: k,
      id: r['Banner ID'],
      t: t,
      kind: r['Loại banner'] || '',
      s: r['Bắt đầu (Global)'],
      e: r['Kết thúc (Global)'],
      src: r['Nguồn ngày'],
      name: r['Thẻ trong banner'] || '',
      pull: r['Nên pull?'] == 'Pull',
      st: r['Tình trạng'],
      nt: num(r['Ngày trừ']),
      nt2: num(r['Ngày trừ 2 (ghi đè)']),
      l2: num(r['Lượt ngày 2']) || 0,
      lp: num(r['Lượt pull']),
      lt: num(r['Lượt cần trả']),
      free: num(r['Free pull']),
      nr: r['Mới / Rerun'],
      g: GMAP[k] || null,
      c: cards[k] || [],
      dot: r['Đợt'] || '',
      kb: r['Kịch bản'] || '',
      sure: num(r['Bản chắc chắn']),
      p1: num(r['% thêm ≥1 bản']),
      mlb: num(r['% MLB (thẻ mới)']),
    });
  });
  B.sort(function (a, b) {
    return a.s - b.s || (a.t < b.t ? 1 : -1);
  });
  m.B = B;
  var pulls = B.filter(function (b) {
    return b.pull && b.nt != null && (b.nt >= TODAY || (b.nt2 != null && b.l2 > 0 && b.nt2 >= TODAY));
  }).sort(function (a, b) {
    return Math.min(a.nt >= TODAY ? a.nt : 9e9, a.nt2 || 9e9) - Math.min(b.nt >= TODAY ? b.nt : 9e9, b.nt2 || 9e9);
  });
  /* mỗi banner có thể trừ carat 2 ngày: ngày 1 = Ngày trừ (Lượt ngày 1), ngày 2 = Ngày trừ 2 (ghi đè) (Lượt ngày 2) */
  var ev = [];
  pulls.forEach(function (p) {
    var l1 = Math.max(0, (p.lt || 0) - p.l2);
    p.cost = 0;
    p.ev = [];
    if (p.nt >= TODAY) ev.push({ p: p, d: p.nt, w: p.nt2 != null ? l1 : p.lt || 0 });
    if (p.nt2 != null && p.l2 > 0 && p.nt2 >= TODAY) ev.push({ p: p, d: p.nt2, w: p.l2 });
  });
  var byDay = {};
  ev.forEach(function (e) {
    (byDay[e.d] = byDay[e.d] || []).push(e);
  });
  Object.keys(byDay).forEach(function (d) {
    var g = byDay[d],
      row = S.filter(function (r) {
        return r.d == d;
      })[0],
      tot = g.reduce(function (a, e) {
        return a + Math.max(0, e.w);
      }, 0);
    g.forEach(function (e) {
      var c = row ? (tot ? (row.chi * Math.max(0, e.w)) / tot : row.chi / g.length) : null;
      e.p.cost = c == null || e.p.cost == null ? null : e.p.cost + c;
      e.p.ev.push(+d);
      if (g.length > 1) e.p.shared = true;
    });
  });
  pulls.forEach(function (p) {
    var last = Math.max.apply(null, p.ev.length ? p.ev : [p.nt]),
      first = Math.min.apply(null, p.ev.length ? p.ev : [p.nt]),
      row = S.filter(function (r) {
        return r.d == last;
      })[0],
      r0 = S.filter(function (r) {
        return r.d == first;
      })[0];
    p.after = row ? row.bal : null;
    p.before = r0 ? r0.bal + r0.chi : null;
    p.ntx = Math.min.apply(null, p.ev.length ? p.ev : [p.nt]);
  });
  m.pev = ev;
  m.pulls = pulls;
  m.next = pulls[0] || null;
  var prev = B.filter(function (b) {
    return b.pull && b.nt != null && b.nt < TODAY;
  }).sort(function (a, b) {
    return b.nt - a.nt;
  })[0];
  m.prevPull = prev ? prev.nt : TODAY - 14;
  /* sưu tập */
  var sao = {};
  D.tblCompUma.forEach(function (r) {
    if (r['Uma ID']) sao[r['Uma ID']] = r['Sao'];
  });
  m.U = D.tblUma
    .filter(function (r) {
      return r['Uma ID'] && r['Có ở Global'] == 'Có';
    })
    .map(function (r) {
      return {
        id: r['Uma ID'],
        n: r['Tên hiển thị'] || r['Nhân vật'],
        c: r['Nhân vật'],
        r: num(r['Độ hiếm']) || 3,
        own: r['Đã có'] == 'Có' ? 1 : 0,
        gl: num(r['Lần đầu ở Global']),
        sao: sao[r['Uma ID']] || null,
        apt: ['Turf', 'Dirt', 'Sprint', 'Mile', 'Medium', 'Long', 'Front', 'Pace', 'Late', 'End'].reduce(function (
          o,
          k,
        ) {
          o[k] = String(r[k] || '')
            .trim()
            .toUpperCase();
          return o;
        }, {}),
      };
    });
  m.SP = D.tblSupport
    .filter(function (r) {
      return r['Card ID'];
    })
    .map(function (r) {
      var gl = num(r['Lần đầu ở Global']);
      if (!(gl > 1)) gl = num(r['Ra mắt Global']);
      return {
        id: r['Card ID'],
        n: r['Tên hiển thị'] || r['Nhân vật'],
        c: r['Nhân vật'],
        type: r['Loại'] || '',
        r: r['Độ hiếm'] || '',
        own: r['Đã có'] == 'Có' ? 1 : 0,
        lb: num(r['LB']),
        gl: gl,
        src: r['Nguồn'] || 'Gacha',
      };
    })
    .map(function (x) {
      /* nguồn banner ghi sai loại thẻ: sửa theo game (bạn xác nhận) */
      var t = SP_TYPE_FIX[x.id];
      if (t && x.type != t) {
        x.n = String(x.n).replace(' – ' + x.type + ' #', ' – ' + t + ' #');
        x.type = t;
      }
      return x;
    })
    .filter(function (x) {
      return x.own || (x.gl > 1 && x.gl <= TODAY);
    });
  m.supName = {};
  m.SP.forEach(function (x) {
    m.supName[x.id] = x.n;
  });
  m.umaName = {};
  m.U.forEach(function (x) {
    m.umaName[x.id] = x.n;
  });
  /* carat */
  m.TH = D.tblThang.filter(function (r) {
    return num(r['Tháng']) != null;
  });
  m.NK = D.tblNhatKySoDu.filter(function (r) {
    return num(r['Ngày']) != null && (num(r['Carat thật']) != null || r['Ghi chú']);
  });
  /* CM */
  var sched = {};
  D.tblCM.forEach(function (r) {
    if (r['CM'] != null) sched[r['CM']] = r;
  });
  m.sched = sched;
  /* Kết quả CM nằm trong Nhật ký PvP (tblNhatKy): Hạng đạt + Uma nhất/nhì + Ghi chú */
  var RK = { Champion: ['A', 1], Second: ['A', 2], Third: ['A', 3] };
  var cmRows = D.tblNhatKy.filter(function (r) {
    return r['Loại'] == 'CM' && r['Kỳ'] != null;
  });
  var hasRes = function (r) {
    return (r['Hạng đạt'] && r['Hạng đạt'] != 'None') || r['Uma của tôi'] || r['Ghi chú'];
  };
  var upcoming = cmRows
    .filter(function (r) {
      return !hasRes(r) && r['Tình trạng'] == 'Chưa tới';
    })
    .slice(0, 2);
  m.CMS = cmRows
    .filter(hasRes)
    .concat(upcoming)
    .map(function (r) {
      var sc = sched[r['Kỳ']] || {},
        hd = String(r['Hạng đạt'] || ''),
        g = '',
        rk = null,
        mm;
      if (RK[hd]) {
        g = RK[hd][0];
        rk = RK[hd][1];
      } else if ((mm = hd.match(/^Group\s+(\w)\s+(\d)/i))) {
        g = mm[1];
        rk = +mm[2];
      } else if ((mm = hd.match(/^Open League\s+(\d)/i))) {
        g = 'Open';
        rk = +mm[1];
      }
      var chua = r['Tình trạng'] == 'Chưa tới',
        toi = r['Uma của tôi'] || null,
        dt = r['Uma đối thủ'] || null;
      /* Hạng 1 → Uma của tôi về nhất; còn lại → Uma đối thủ về nhất, Uma của tôi về nhì */
      var thang = rk == 1;
      return {
        id: r['Kỳ'],
        cup: sc['Cup'] || String(r['Tên'] || '').replace(/^Champions Meeting \d+ /, ''),
        tr: (sc['Trường đua'] || '') + (sc['Mét'] ? ' ' + sc['Mét'] + 'm' : ''),
        g: chua ? '' : g,
        r: chua ? null : rk,
        w1: thang ? toi : dt,
        o1: thang ? 'Me' : 'Opponent',
        w2: thang ? dt : toi,
        o2: thang ? 'Opponent' : 'Me',
        m: r['Ghi chú'] || '',
        sc: r['Kịch bản'] || '',
        s: sc['Bắt đầu (Global)'],
        e: sc['Kết thúc (Global)'],
        surf: sc['Mặt sân'] || '',
        dist: sc['Cự ly'] || '',
      };
    })
    .sort(function (a, b) {
      return a.id - b.id;
    });
  m.nextCM =
    D.tblCM
      .filter(function (r) {
        return num(r['Kết thúc (Global)']) != null && r['Kết thúc (Global)'] >= TODAY;
      })
      .sort(function (a, b) {
        return a['Bắt đầu (Global)'] - b['Bắt đầu (Global)'];
      })[0] || null;
  m.LoH = D.tblLoH.filter(function (r) {
    return r['LoH'] != null;
  });
  m.pvp = D.tblNhatKy.filter(function (r) {
    return r['Loại'];
  });
  m.checks = D.checks || [];
  /* tên Uma theo tên nhân vật → ID (dự phòng cho CM thiếu ID) */
  m.charId = {};
  m.U.forEach(function (x) {
    if (!m.charId[x.c]) m.charId[x.c] = x.id;
  });
  m.dispId = {};
  D.tblUma.forEach(function (r) {
    if (r['Uma ID'] && r['Tên hiển thị']) m.dispId[r['Tên hiển thị']] = r['Uma ID'];
  });
  return m;
}
function bnName(b) {
  return b.c.length
    ? b.c
        .map(function (c) {
          return c.n;
        })
        .join(' · ')
    : b.name;
}
function special(b) {
  return !/^(Thường|Rerun)$/.test(b.kind);
}
function isoD(v) {
  var n = num(v);
  if (n == null) return null;
  return new Date((n - 25569) * 864e5).toISOString().slice(0, 10);
}
function isoT(ms) {
  var d = new Date(ms),
    p = function (x) {
      return ('0' + x).slice(-2);
    };
  return (
    d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes())
  );
}
function cmSched(r) {
  var s = num(r && r['Bắt đầu (Global)']);
  if (s == null) return null;
  var g = function (k, off) {
    var v = num(r[k]);
    return v != null ? v : s + off;
  };
  return [
    [T('Mở đăng ký'), g('Mở đăng ký', -3 + 5 / 24)],
    ['Round 1', g('Round 1', 5 / 24)],
    ['Round 2', g('Round 2', 2 + 5 / 24)],
    [T('Đóng ĐK Finals'), g('Đóng ĐK Finals', 4 + 17 / 24)],
    ['Finals', g('Finals', 5 + 5 / 24)],
  ];
}
function nowVN() {
  return Date.now() / 864e5 + 25569 + 7 / 24;
}
function hm(v) {
  var m = Math.round((v - Math.floor(v)) * 1440);
  if (m >= 1440) m = 1439;
  return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
}
function dmhm(v) {
  return dm(Math.floor(v + 1e-9)) + ' ' + hm(v);
}
function cmLeft(v) {
  var d = v - nowVN();
  if (d <= 0) return '';
  var dd_ = Math.floor(d),
    h = Math.floor((d - dd_) * 24),
    mi = Math.floor(((d - dd_) * 24 - h) * 60);
  return dd_ >= 1 ? T('còn {d} ngày {h} giờ', { d: dd_, h: h }) : T('còn {h} giờ {m} phút', { h: h, m: mi });
}
function savedLabel(ms) {
  var d = new Date(ms);
  return (
    ('0' + d.getHours()).slice(-2) +
    ':' +
    ('0' + d.getMinutes()).slice(-2) +
    ' ' +
    ('0' + d.getDate()).slice(-2) +
    '/' +
    ('0' + (d.getMonth() + 1)).slice(-2)
  );
}
async function gtBanners() {
  if (GTB) return GTB;
  try {
    var c = JSON.parse(localStorage.getItem('oishi-gtb') || 'null');
    if (c && Date.now() - c.t < 3 * 864e5) return (GTB = c.m);
  } catch (e) {}
  try {
    var mf = await fetch('https://gametora.com/data/manifests/umamusume.json').then(function (r) {
        return r.json();
      }),
      m = {};
    for (var k of ['gacha/char_banners', 'gacha/support_banners']) {
      var j = await fetch('https://gametora.com/data/umamusume/' + k + '.' + mf[k] + '.json').then(function (r) {
        return r.json();
      });
      j.forEach(function (x) {
        var by = {};
        (x.banners.ja || []).forEach(function (b) {
          by[b.id] = [b.id, null];
        });
        (x.banners.en || []).forEach(function (b) {
          by[b.id] = [b.id, Math.round(b.start / 864) / 100 + 25569];
        });
        m[x.card_id || x.support_id] = Object.values(by);
      });
    }
    GTB = m;
    try {
      localStorage.setItem('oishi-gtb', JSON.stringify({ t: Date.now(), m: m }));
    } catch (e) {}
  } catch (e) {
    GTB = {};
  }
  return GTB;
}
function gPick(C, st, ids) {
  var sc = {};
  ids.forEach(function (c) {
    (C[c] || []).forEach(function (b) {
      var d = b[1] != null ? Math.abs(b[1] - st) : 999;
      (sc[b[0]] = sc[b[0]] || { id: b[0], n: 0, d: d }).n++;
    });
  });
  var all = Object.keys(sc).map(function (k) {
      return sc[k];
    }),
    L = all
      .filter(function (x) {
        return x.d <= 21;
      })
      .sort(function (a, b) {
        return b.n - a.n || a.d - b.d;
      });
  if (L[0]) return L[0].id;
  var F = all.filter(function (x) {
    return x.n == ids.length;
  });
  return F.length == 1 ? F[0].id : null;
}

var TODAY = calcToday();
var D = null,
  M = null;

/* ===== Oishi_Main v3 → dạng bảng cũ =====
   v3 dùng cột tiếng Anh (nh = bảng nhập, gop = đã gộp Log, tinh = Power Query tính, dm = danh mục).
   Hàm này đổi tên cột + giá trị (Yes → Có, Pull/Skip → Pull/Không...) về đúng dạng Oishi_Main cũ. */
function v3Map(rows, map, fix) {
  return (rows || []).map(function (r) {
    var o = {};
    Object.keys(map).forEach(function (k) {
      var src = map[k];
      o[k] = typeof src == 'function' ? src(r) : src in r ? r[src] : null;
    });
    if (fix) fix(o, r);
    return o;
  });
}
function v3YN(v) {
  return v == 'Yes' ? 'Có' : v == 'No' ? 'Không' : v == null ? null : v;
}
function v3Src(v) {
  return v == 'Official' ? 'Chính thức' : v == 'Predicted' ? 'Dự kiến' : v;
}
function v3St(v) {
  return v == 'Done' ? 'Đã qua' : v == 'Live' ? 'Đang chạy' : v == 'Open' ? 'Đang mở' : v == 'Upcoming' ? 'Sắp tới' : v;
}
/* v3: đọc bảng từ Excel. Có bộ tính web (13_engine.js) thì giữ lại đầu vào (D.eng) để tính lại ngay
   mỗi khi Log thay đổi, không cần Excel Refresh All. Excel vẫn tính song song để đối chiếu. */
var V3_ENG_IN = ['nhConstant', 'nhSetting', 'nhBalance', 'nhPull', 'nhSelector', 'nhCup', 'nhTeam', 'nhMilestone', 'nhUma',
  'dmBanner', 'dmUma', 'dmOwned', 'dmCup', 'dmReward', 'dmRank', 'dmEvent', 'dmEventPay', 'dmCampaign', 'dmScenario', 'dmSelector', 'tblChangelog'];
async function xlTables(wb) {
  var T = {};
  var need = ['tinhDay', 'tinhMonth', 'tinhBanner', 'tinhBannerCard', 'tinhSupport', 'tinhSelector', 'tinhCup', 'tinhCheck', 'tinhPayout',
    'gopBalance', 'gopTeam', 'gopMilestone'].concat(V3_ENG_IN);
  for (var i = 0; i < need.length; i++) T[need[i]] = (await wb.table(need[i])) || [];
  return T;
}
async function extractV3(wb) {
  var T = await xlTables(wb);
  var eng = null;
  if (typeof OE != 'undefined' && T.dmBanner.length && T.tinhPayout.length) {
    eng = Object.assign({}, OE.catalogFromTinh(T));
    V3_ENG_IN.forEach(function (n) {
      eng[n] = T[n];
    });
    /* Kiểm tra #30 (API đổi cấu trúc) chỉ Excel tính được vì web không đọc API: mang kết quả sang */
    var c30 = T.tinhCheck.filter(function (r) {
      return r.No == 30;
    })[0];
    eng.apiMissing = c30 ? num(c30.Errors) || 0 : 0;
    eng.apiFix = c30 ? c30.Fix : null;
  }
  var out = null;
  if (eng)
    try {
      out = v3Compute(eng);
    } catch (e) {
      console.error('Bộ tính web lỗi, dùng số từ Excel', e);
      eng = null;
    }
  if (!out) out = mapV3(T);
  out.eng = eng;
  if (eng) out.parity = v3Parity(T.tinhDay, out.tblSoCarat);
  return out;
}
/* ===== v4.0: chạy KHÔNG CẦN EXCEL =====
   Danh mục game dựng từ du_lieu\calculator-data.json + GameTora (15_catalog.js); bảng nhập (Cài đặt, Hằng số,
   sheet Uma, Kế hoạch pull...) lấy từ bản nền du_lieu\oishi_nen.json. Bản nền được ghi lại mỗi khi dashboard đọc
   một Oishi_Main.xlsx mới hơn, nên sửa trong Excel vẫn được nhận; cài đặt sửa ở Log (tab Settings) thì thắng bản nền. */
var NEN_TABLES = ['nhConstant', 'nhSetting', 'nhBalance', 'nhPull', 'nhSelector', 'nhCup', 'nhTeam', 'nhMilestone', 'nhUma', 'tblChangelog'];
function nenFrom(T, ms) {
  var t = {};
  NEN_TABLES.forEach(function (n) { t[n] = T[n] || []; });
  return { v: 1, from: 'Oishi_Main.xlsx', xlsxMs: ms || null, at: new Date().toISOString(), tables: t };
}
/* F = { api, gtc, gts, comp, nen } đã đọc JSON; old = danh mục lần trước (dùng khi GameTora lỗi) */
function extractJson(F, old) {
  var nen = F.nen ? F.nen.tables || F.nen : {};
  var eng = OC.build({ api: F.api, gtc: F.gtc, gts: F.gts, comp: F.comp, nhUma: nen.nhUma || [], today: TODAY, old: old });
  NEN_TABLES.forEach(function (n) { eng[n] = nen[n] || []; });
  var out = v3Compute(eng);
  out.eng = eng;
  out.src = 'json';
  return out;
}
/* Đối chiếu số dư theo ngày: Excel (Power Query) vs web. Lệch khi Log mới chưa được Excel Refresh All */
function v3Parity(xlDay, webSo) {
  var w = {};
  (webSo || []).forEach(function (r) {
    w[r['Ngày']] = r['Số dư'];
  });
  var n = 0,
    bad = 0;
  (xlDay || []).forEach(function (r) {
    if (r.Balance == null || r.Balance === '') return;
    n++;
    if (Math.abs(num(r.Balance) - num(w[r.Date])) > 0.5) bad++;
  });
  return { days: n, diff: bad };
}
/* Tính lại toàn bộ bằng bộ tính web với Log + ghi chú riêng hiện tại */
function v3Compute(eng) {
  var R = OE.run(
    Object.assign({}, eng, {
      today: TODAY,
      log: typeof NH != 'undefined' ? NH : null,
      priv: typeof NR != 'undefined' ? NR : null,
    }),
  );
  var out = mapV3(Object.assign({}, eng, R));
  out.engOn = true;
  return out;
}
function mapV3(T) {
  var out = { v3: true, schema: {} };
  var set = {};
  T.nhSetting.forEach(function (r) {
    if (r.Name) set[String(r.Name).trim()] = r.Value;
  });
  var rk = function (v) {
    return v == 'Not entered' ? 'Không tham gia' : v;
  };
  out.ranks = { CM: set.CMRank, LoH: set.LoHRank, Club: set.ClubRank, TT: set.TeamTrialsClass };
  out.rankList = { CM: [], LoH: [] };
  T.dmRank.forEach(function (r) {
    if (r.Kind == 'CM') out.rankList.CM.push(rk(String(r.Rank)));
    if (r.Kind == 'LoH' && r.Rank != 'None' && r.Rank != 'Not entered') out.rankList.LoH.push(String(r.Rank));
  });
  out.tblSoCarat = v3Map(T.tinhDay, {
    'Ngày': 'Date', 'Đăng nhập': 'Login', 'Hàng tháng': 'Monthly', 'Team Trials': 'Team Trials', 'Event': 'Event', 'CM/LoH': 'CM LoH',
    'Dịp đặc biệt': 'Special', 'Tổng thu': 'Income', 'Lượt Uma cần': 'Uma Pulls Needed', 'Ticket Uma nhận': 'Uma Tickets In',
    'Ticket Uma dùng': 'Uma Tickets Used', 'Ticket Uma còn': 'Uma Tickets Left', 'Lượt Support cần': 'Support Pulls Needed',
    'Ticket Support nhận': 'Support Tickets In', 'Ticket Support dùng': 'Support Tickets Used', 'Ticket Support còn': 'Support Tickets Left',
    'Chi (carat)': 'Spend', 'Số dư': 'Balance' });
  out.tblNhatKySoDu = v3Map(T.gopBalance, {
    'Ngày': 'Date', 'Dự báo': 'Forecast', 'Carat thật': 'Carats', 'Ghi chú': 'Note', 'Bỏ qua?': function (r) { return v3YN(r.Exclude); },
    'Ticket Uma': 'Uma Tickets', 'Ticket Support': 'Support Tickets', 'Carat trả phí': 'Paid Carats', 'Chênh lệch': 'Diff', 'Số ngày': 'Days',
    'Chênh / 30 ngày': 'Diff per 30 Days', '% sai số': 'Error %' }, function (o) {
    ['Chênh lệch', 'Số ngày', 'Chênh / 30 ngày', '% sai số'].forEach(function (k) { if (o[k] == null) o[k] = ''; });
  });
  var kindVI = { Standard: 'Thường' };
  out.tblBanner = v3Map(T.tinhBanner, {
    'Banner ID': 'Banner ID', 'Loại banner': function (r) { return kindVI[r['Banner Type']] || r['Banner Type']; },
    'Bắt đầu (Global)': 'Start', 'Kết thúc (Global)': 'End', 'Bắt đầu (JP)': 'JP Start', 'Nguồn ngày': function (r) { return v3Src(r['Date Source']); },
    'Loại thẻ': 'Card Type', 'Thẻ trong banner': function (r) { return String(r.Cards || '').replace(/^\[Choose 1\] All Uma/, '[Chọn 1] Tất cả Uma').replace(/^\[Choose 1\]/, '[Chọn 1]'); },
    'Free pull': 'Free Pulls', 'Giới hạn': function (r) { return v3YN(r.Limited); },
    'Nên pull?': function (r) { return r.Plan == 'Skip' ? 'Không' : r.Plan; }, 'Số pity (ghi đè)': 'Pity Override', 'Lượt thực tế': 'Actual Pulls',
    'Số thẻ': 'Card Count', 'Thẻ mới': 'New Cards',
    'Mới / Rerun': function (r) { var v = r['New or Rerun']; return v == 'New' ? 'Mới' : v == 'Choice banner' ? 'Banner chọn' : v; },
    'Thẻ chưa có': 'Not Owned', 'Support chưa MLB': 'Not MLB', 'Tình trạng': function (r) { return v3St(r.Status); },
    'Lượt pull': 'Pulls', 'Lượt cần trả': 'Paid Pulls', 'Lượt tiết kiệm': 'Saved Pulls', 'Ngày trừ': 'Pay Date', 'Tháng': 'Month', 'Còn (ngày)': 'Days Left',
    'Đợt': 'Campaign', 'Kịch bản': 'Scenario', 'Bản chắc chắn': 'Sure Copies', '% thêm ≥1 bản': 'Chance 1+ Copy', '% MLB (thẻ mới)': 'Chance MLB',
    'Ngày trừ (ghi đè)': 'Pay Date Override', 'Ngày trừ 2 (ghi đè)': 'Pay Date 2', 'Lượt ngày 2 (ghi đè)': 'Day 2 Pulls Override',
    'Lượt ngày 2': 'Day 2 Pulls', 'Lượt ngày 1': 'Day 1 Pulls' });
  out.tblBannerThe = v3Map(T.tinhBannerCard, {
    'Banner ID': 'Banner ID', 'Bắt đầu (Global)': 'Start', 'Kết thúc (Global)': 'End', 'Loại thẻ': 'Card Type', 'ID': 'Card ID', 'Tên': 'Name',
    'Phân loại': 'Class', 'Giới hạn': function (r) { return v3YN(r.Limited); }, 'Lần xuất hiện': 'Appearance',
    'Mới / Rerun': function (r) { var v = r['New or Rerun']; return v == 'New' ? 'Mới' : v ? String(v).replace(/^Rerun (\d+)/, 'Rerun lần $1') : ''; },
    'Sở hữu': function (r) { var v = r.Ownership; return v == 'Owned' ? 'Đã có' : v == 'Not owned' ? 'Chưa có' : v == null ? '' : v; },
    'Banner đã chọn Pull': 'Planned Pull' });
  out.tblUma = v3Map(T.dmUma, {
    'Uma ID': 'Uma ID', 'Character ID': 'Character ID', 'Nhân vật': 'Character', 'Nhân vật (JP)': 'Character (JP)', 'Outfit (JP)': 'Outfit (JP)',
    'Outfit (EN)': 'Outfit (EN)', 'Độ hiếm': 'Stars', 'Turf': 'Turf', 'Dirt': 'Dirt', 'Sprint': 'Sprint', 'Mile': 'Mile', 'Medium': 'Medium', 'Long': 'Long',
    'Front': 'Front', 'Pace': 'Pace', 'Late': 'Late', 'End': 'End', 'Có ở Global': function (r) { return v3YN(r['On Global']); }, 'Ra mắt JP': 'JP Release',
    'Nguồn': 'Data Source', 'Ghi chú': 'Note', 'Tên hiển thị': 'Display Name', 'Lần đầu ở Global': function (r) { return r['First Global'] == null ? 0 : r['First Global']; }, 'Số lần có banner': 'Banner Count',
    'Đã có': function (r) { return r.Owned == 'Yes' ? 'Có' : ''; } });
  var srcVI = { 'Story Event': 'Event cốt truyện', 'Main Story': 'Cốt truyện chính', 'Limited Quest': 'Nhiệm vụ giới hạn', Promo: 'Quà khuyến mãi', Shop: 'Shop đổi' };
  out.tblSupport = v3Map(T.tinhSupport, {
    'Card ID': 'Card ID', 'Nhân vật': 'Character', 'Loại': 'Type', 'Độ hiếm': 'Rarity', 'Ra mắt JP': 'JP Release',
    'Đã có': function (r) { return r.Owned == 'Yes' ? 'Có' : null; }, 'LB': 'LB', 'Nguồn': function (r) { return srcVI[r.Source] || r.Source; },
    'Ra mắt Global': 'Global Release', 'Lần đầu ở Global': 'First Global', 'Số lần có banner': 'Banner Count', 'Tên hiển thị': 'Display Name',
    'Từ quà chọn': 'From Selector', 'LB dự kiến': 'Expected LB' });
  out.tblCompUma = v3Map(T.dmOwned.filter(function (r) { return r['Card Type'] == 'Uma'; }), { 'Uma ID': 'ID', 'Sao': 'Stars', 'Potential': 'Potential' });
  out.tblThang = v3Map(T.tinhMonth, {
    'Tháng': 'Month', 'Đăng nhập': 'Login', 'Hàng tháng': 'Monthly', 'Team Trials': 'Team Trials', 'Event': 'Event', 'CM/LoH': 'CM LoH',
    'Dịp đặc biệt': 'Special', 'Tổng thu': 'Income', 'Chi (carat)': 'Spend', 'Số dư cuối tháng': 'End Balance' });
  var cupCols = { 'Trường đua': 'Track', 'Mặt sân': 'Surface', 'Cự ly': 'Distance', 'Mét': 'Length (m)', 'Hướng': 'Direction', 'Mùa': 'Season',
    'Thời tiết': 'Weather', 'Mặt đất': 'Ground', 'Bắt đầu (Global)': 'Start', 'Kết thúc (Global)': 'End', 'Bắt đầu (JP)': 'JP Start',
    'Nguồn ngày': function (r) { return v3Src(r['Date Source']); },
    'Tình trạng': function (r) { var t = calcToday(); return r.End != null && r.End < t ? 'Đã diễn ra' : r.Start != null && r.Start <= t ? 'Đang diễn ra' : 'Sắp tới'; } };
  out.tblCM = v3Map(T.dmCup.filter(function (r) { return r['Cup Type'] == 'CM'; }), Object.assign({ CM: 'Cup No', Cup: 'Name' }, cupCols, {
    'Mở đăng ký': 'Registration Opens', 'Round 1': 'Round 1', 'Round 2': 'Round 2', 'Đóng ĐK Finals': 'Finals Registration Closes', Finals: 'Finals' }));
  out.tblLoH = v3Map(T.dmCup.filter(function (r) { return r['Cup Type'] == 'LoH'; }), Object.assign({ LoH: 'Cup No' }, cupCols));
  out.tblNhatKy = v3Map(T.tinhCup, {
    'Loại': 'Cup Type', 'Kỳ': 'Cup No', 'Tên': function (r) { return r['Cup Type'] == 'CM' ? 'Champions Meeting ' + r['Cup No'] + ' ' + r.Name : r.Name; }, 'Kết thúc (Global)': 'End', 'Hạng đạt': function (r) { return rk(r.Rank); },
    'Uma của tôi': 'My Uma', 'Uma đối thủ': 'Rival Uma', 'Kịch bản': 'Scenario', 'Ghi chú': 'Note', 'Link': 'Link', 'Thắng': 'Wins', 'Số trận': 'Races',
    'Mã': 'Cup Key', 'Tình trạng': function (r) { return r.Status == 'Done' ? 'Đã qua' : 'Chưa tới'; }, 'WR': function (r) { return r['Win Rate'] == null ? '' : r['Win Rate']; } });
  out.tblEvent = v3Map(T.dmEvent, {
    'Event': 'Event', 'Bắt đầu': 'Start', 'Kết thúc': 'End', 'Carat nhận ngay': 'Carats Now', 'Carat trong event': 'Carats Throughout',
    'Ticket Uma': 'Uma Tickets', 'Ticket Support': 'Support Tickets', 'Nguồn ngày': function (r) { return v3Src(r['Date Source']); },
    'Carat/ngày': function (r) { var n = num(r.End) - num(r.Start) + 1; return n > 0 ? (num(r['Carats Throughout']) || 0) / n : 0; } });
  out.tblCotMoc = v3Map(T.gopMilestone, {
    'Ngày': 'Date', 'Loại': 'Type', 'Tiêu đề': 'Title', 'Câu chuyện': 'Story', 'ID ảnh': 'Image ID', 'Nổi bật': function (r) { return v3YN(r.Featured); },
    'Mã mốc': 'Milestone ID' });
  out.tblChangelog = v3Map(T.tblChangelog, { 'Phiên bản': 'Version', 'Ngày': 'Date', 'Loại': 'Type', 'Nội dung': 'Change', 'Sheet': 'Sheets' });
  var kindSel = { 'Paid Uma Selector': 'Uma Selector trả phí', 'Paid SSR Selector': 'SSR Selector trả phí' };
  out.tblSelector = v3Map(T.tinhSelector, {
    'Mã': 'Selector ID', 'Đợt': 'Campaign', 'Loại': function (r) { return kindSel[r.Kind] || r.Kind; }, 'Tên': 'Name', 'Loại thẻ': 'Card Type',
    'Mở': 'Open', 'Kết thúc': 'End', 'Giá (USD)': 'Price (USD)', 'Carat trả phí kèm': 'Paid Carats', 'Số bước': 'Steps', 'Ngày chốt JP': 'JP Cutoff',
    'Dự kiến': function (r) { return v3YN(r.Predicted); }, 'Mua?': function (r) { return v3YN(r.Buy); }, 'Thẻ chọn': 'Picked Card',
    'Card ID': function (r) { var v = r['Card ID']; return v == 'Not found' ? 'Không tìm thấy' : v == null || v === '' ? null : isNaN(+v) ? v : +v; },
    'Số thẻ chọn được': 'Pool Size', 'Thẻ còn thiếu': 'Missing in Pool', 'Tình trạng': function (r) { return v3St(r.Status); } });
  var myUma = {};
  T.tinhCup.forEach(function (r) { myUma[r['Cup Key']] = r['My Uma']; });
  out.tblDoiHinh = v3Map(T.gopTeam, {
    'Uma NK': function (r) { return myUma[r['Cup Key']] == null ? null : myUma[r['Cup Key']]; },
    'Mã': 'Cup Key', 'Vị trí': 'Slot', 'Uma ': 'Uma', 'Style': 'Style', 'Có trong NK': function (r) { return r['Cup Exists'] == 'Yes' ? 1 : 0; },
    'Khớp?': function (r) { return r['Matches Log'] == 'Yes' ? 'Khớp' : r['Matches Log'] == 'No' ? 'Lệch' : null; },
    'Uma hợp lệ?': function (r) { return v3YN(r['Uma Valid']); } });
  /* hằng số: tên tiếng Anh ở v3 → tên cũ mà web đang dùng (nhK) */
  var hsOld = { CaratsPerPull: 'CaratMoiLuot', DailyLogin: 'DangNhapNgay', MondayBonus: 'DangNhapThu2', MonthlyGift: 'ThuongDauThang', MiscMonthly: 'LatVatCarat',
    TrainingPassStart: 'TPassBatDau', TrainingPassDay: 'TPassNgay', TrainingPassCarats: 'TPassCarat', TrainingPassTickets: 'TPassTicket', HolidayGift: 'QuaDipCarat',
    CycleGift: 'Qua50Carat', CycleDays: 'Qua50ChuKy', PityPulls: 'LuotPity' };
  out.tblHangSo = v3Map(T.nhConstant, { 'Tên': function (r) { return hsOld[r.Name] || r.Name; }, 'Giá trị': 'Value', 'Đơn vị': 'Unit', 'Ý nghĩa': 'Meaning', 'Nguồn': 'Source' });
  out.hang = {};
  out.tblHangSo.forEach(function (r) {
    var v = num(r['Giá trị']);
    if (r['Tên'] && v != null) out.hang[String(r['Tên']).trim()] = v;
  });
  Object.keys(out).forEach(function (k) {
    if (/^tbl/.test(k)) out.schema[k] = out[k].length ? Object.keys(out[k][0]) : [];
  });
  /* Kiểm tra: 2 lỗi đã biết mang đúng tên cũ để cảnh báo "dữ liệu cũ" bỏ qua chúng */
  var knownVI = { 3: 'Uma trong banner không có ở sheet Uma', 5: 'Thẻ trong banner thiếu ID' };
  out.checks = T.tinhCheck.map(function (r) {
    var name = r.Known == 'Yes' && knownVI[r.No] ? knownVI[r.No] : r.Check;
    return [name, r.Errors, r.Result == 'OK' ? 'OK' : 'Kiểm tra', r.Fix, r.No, r.Known == 'Yes'];
  });
  out.ckTot = { row: '?', v: T.tinhCheck.filter(function (r) { return r.Result != 'OK'; }).length };
  return out;
}
/* Dùng chung cho mọi trang: ngôn ngữ EN/VI (X, V, applyLang), $, ngày tháng, hạng an toàn (grade),
   nhãn độ tin cậy (conf), ảnh thẻ (cardImg, fr = khung theo độ hiếm), biểu tượng loại thẻ. */
'use strict';

LANG = 'en';
try {
  LANG = localStorage.getItem('oishi3-lang') || 'en';
} catch (e) {}
function X(en, vi) {
  return LANG == 'vi' ? vi : en;
}
function V(v) {
  v = String(v == null ? '' : v);
  if (LANG == 'vi') return v;
  if (VAL[v]) return VAL[v];
  return v.replace(/^Rerun lần (\d+)/, 'Rerun $1').replace(/^Thiếu/, 'Short');
}
function applyLang() {
  document.documentElement.lang = LANG;
  [].forEach.call(document.querySelectorAll('[data-vi]'), function (e) {
    if (e.dataset.en == null) e.dataset.en = e.innerHTML;
    e.innerHTML = LANG == 'vi' ? e.dataset.vi : e.dataset.en;
  });
  $('btnLang').textContent = LANG == 'vi' ? 'EN' : 'VI';
}
function $(id) {
  return document.getElementById(id);
}
var cardSrc = function (id) {
  return id >= 100000
    ? GT + 'characters/chara_stand_' + String(id).slice(0, 4) + '_' + id + '.png'
    : GT + 'supports/support_card_s_' + id + '.png';
};

/* Xác suất để hiển thị (như carat calc v2.34): không thể xảy ra với số lượt này → "–" (không ghi 0%),
   rất nhỏ → "<1%", gần chắc nhưng chưa chắc → ">99%" */
function odds(p) {
  if (p == null || !isFinite(p)) return '';
  if (p <= 1e-9)
    return '<span title="' + X("Can't happen with this many pulls", 'Không thể xảy ra với số lượt này') + '">–</span>';
  if (p < 0.005) return '&lt;1%';
  if (p < 1 && p > 0.995) return '&gt;99%';
  return Math.round(p * 100) + '%';
}
function pullsOf(c) {
  return Math.max(0, Math.floor((c || 0) / 150));
}
function delta(v, unit) {
  if (v == null || !isFinite(v) || Math.round(v) == 0) return '';
  var up = v > 0;
  return '<span class="dl ' + (up ? 'up' : 'dn') + '">' + (up ? '▲ +' : '▼ −') + N(Math.abs(v)) + '</span> ' + unit;
}
function gradeB(v) {
  var g = grade(v);
  return (
    '<span class="grade ' +
    g[0] +
    '" title="' +
    X('Safety grade: S ≥ 90k, A ≥ 60k, B ≥ 30k, C ≥ 0', 'Hạng an toàn: S ≥ 90k, A ≥ 60k, B ≥ 30k, C ≥ 0') +
    '">' +
    g[1] +
    '</span>'
  );
}
var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fdy(v) {
  var d = dd(v);
  return LANG == 'vi' ? dmy(v) : MONS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
}
function fd(v) {
  var d = dd(v);
  return LANG == 'vi' ? dm(v) : MONS[d.getUTCMonth()] + ' ' + d.getUTCDate();
}
function span(s, e) {
  return X(fd(s) + ', 5:00 – ' + fd(e) + ', 4:59', fd(s) + ' 5:00 → ' + fd(e) + ' 4:59');
}
function until(s, e) {
  var soon = s > TODAY,
    n = soon ? s - TODAY : e - TODAY;
  return (
    '<span class="cdp' +
    (soon ? ' soon' : '') +
    '">' +
    (soon
      ? X('In ' + n + (n == 1 ? ' day' : ' days'), n + ' ngày nữa')
      : X('Ends in ' + n + (n == 1 ? ' day' : ' days'), 'Còn ' + n + ' ngày')) +
    '</span>'
  );
}
/* ===== Companion pass: confidence labels, status strip, stale warning, what's new ===== */
function conf(k, why) {
  var L = k == 'o' ? X('Official', 'Chính thức') : k == 'e' ? X('Estimated', 'Dự kiến') : '?';
  var t =
    why ||
    (k == 'o'
      ? X('Dates announced by the game (from the API)', 'Ngày do game công bố (lấy từ API)')
      : k == 'e'
        ? X('Not announced yet; dates estimated from the JP schedule', 'Chưa công bố; ngày ước tính theo lịch JP')
        : X('Data missing in Oishi_Main', 'Thiếu dữ liệu trong Oishi_Main'));
  return (
    '<span class="cf cf-' +
    k +
    '" title="' +
    esc(t) +
    '" tabindex="0">' +
    (k == 'o' ? '<i>✓</i>' : k == 'e' ? '<i>≈</i>' : '') +
    L +
    '</span>'
  );
}
function srcConf(v) {
  v = String(v || '');
  return v == 'Chính thức'
    ? conf('o')
    : v == 'Dự kiến'
      ? conf('e')
      : conf('q', X('"Nguồn ngày" is empty for this row', 'Dòng này trống cột "Nguồn ngày"'));
}
function inDays(n) {
  return n <= 0 ? X('today', 'hôm nay') : n == 1 ? X('tomorrow', 'ngày mai') : X('in ' + n + ' days', n + ' ngày nữa');
}
function dayBox(d) {
  var x = dd(d);
  return (
    '<div class="dt"><b>' +
    x.getUTCDate() +
    '</b><span>' +
    (LANG == 'vi' ? 'TH' + (x.getUTCMonth() + 1) : MONS[x.getUTCMonth()].toUpperCase()) +
    '</span></div>'
  );
}
function grade(v) {
  return v == null
    ? ['g-c', '?']
    : v >= 90000
      ? ['g-s', 'S']
      : v >= 60000
        ? ['g-a', 'A']
        : v >= 30000
          ? ['g-b', 'B']
          : v >= 0
            ? ['g-c', 'C']
            : ['g-d', 'D'];
}
function umaRemote(id) {
  return GT + 'characters/chara_stand_' + String(id).slice(0, 4) + '_' + id + '.png';
}
function supRemote(id) {
  return GT + 'supports/tex_support_card_' + id + '.png';
}
function cardImg(id, cls, extra, big) {
  if (!id) return '<span class="noimg ' + (cls || '') + '">?</span>';
  if (id < 100000 && !big)
    /* Support ở ô nhỏ: dùng icon vuông 128px của GameTora (đủ cả thẻ), offline thì về ảnh trong Oishi_anh, thu nhỏ trọn khung */
    return (
      '<img class="ss ' +
      (cls || '') +
      '" loading="lazy" src="' +
      GT +
      'supports/support_card_s_' +
      id +
      '.png" data-r="Oishi_anh/' +
      id +
      '.png" data-r2="' +
      supRemote(id) +
      '" onerror="imgFb(this)" alt=""' +
      (extra || '') +
      '>'
    );
  if (big && id < 100000)
    return (
      '<img class="sbig ' +
      (cls || '') +
      '" loading="lazy" src="' +
      supRemote(id) +
      '" data-r="Oishi_anh/' +
      id +
      '.png" onerror="imgFb(this)" alt=""' +
      (extra || '') +
      '>'
    );
  var r = id >= 100000 ? umaRemote(id) : supRemote(id);
  return (
    '<img class="' +
    (big && id < 100000 ? 'sbig ' : '') +
    (cls || '') +
    '" loading="lazy" src="Oishi_anh/' +
    id +
    '.png" data-r="' +
    r +
    '" onerror="imgFb(this)" alt=""' +
    (extra || '') +
    '>'
  );
}

function ucUma(id) {
  var v = typeof UCM != 'undefined' && UCM.U[id];
  if (!v) return null;
  var p = v.split('|');
  return [
    UC + 'umas_layered/base/' + id + '-' + p[0] + '.webp',
    UC + 'umas_layered/foreground/' + id + '-' + (p[1] || p[0]) + '.webp',
  ];
}
function ucSup(id) {
  var v = typeof UCM != 'undefined' && UCM.S[id];
  if (!v) return null;
  return (
    UC + 'support_cards_borderless/' + id + '-' + v + (v.indexOf('.') > 0 && /\.(png|webp|jpg)$/.test(v) ? '' : '.webp')
  );
}
window.lpErr = function (im) {
  var box = im.closest('.lp');
  if (!box) return;
  box.classList.add('nolay');
  var fg = box.querySelector('.fg');
  if (fg) fg.remove();
  im.outerHTML = cardImg(+box.dataset.id);
};
window.saErr = function (im) {
  var box = im.closest('.sa');
  if (!box) return;
  box.classList.add('noart');
  im.outerHTML = cardImg(+box.dataset.id, '', '', true);
};
window.artErr = function (im) {
  var box = im.parentNode,
    g = box.dataset.g;
  if (g && im.src.indexOf('gametora') < 0) {
    im.src = GT + 'en/gacha/img_bnr_gacha_' + g + '.png';
    return;
  }
  var b = M.B.filter(function (x) {
    return x.k == box.dataset.fb;
  })[0];
  box.classList.add('noart');
  box.innerHTML = b ? thumbs(b) : '';
};
var FAV = 'Agnes Digital',
  RMAP = null;
function rarOf(id) {
  if (!id || !M) return '';
  if (!RMAP) {
    RMAP = {};
    M.U.forEach(function (x) {
      RMAP[x.id] = 'u' + (x.c == FAV ? ' fav' : '');
    });
    M.SP.forEach(function (x) {
      RMAP[x.id] = (x.r == 'SR' ? 'sr' : x.r == 'R' ? 'r' : 'ssr') + (x.c == FAV ? ' fav' : '');
    });
  }
  return RMAP[id] || (id >= 100000 ? 'u' : 'ssr');
}
function fr(id, inner, extra) {
  return '<span class="frm ' + rarOf(id) + (extra ? ' ' + extra : '') + '">' + inner + '</span>';
}
window.imgFb = function (im) {
  var d = im.dataset;
  if (d.r && im.src.indexOf(d.r) < 0 && !d.u1) {
    d.u1 = 1;
    im.classList.add('fb');
    im.src = d.r;
  } else if (d.r2 && !d.u2) {
    d.u2 = 1;
    im.classList.add('fb');
    im.src = d.r2;
  } else {
    im.onerror = null;
    var ph = document.createElement('span');
    ph.className = 'noimg ph ' + im.className.replace(/\bfb\b/, '');
    ph.textContent = '?';
    im.replaceWith(ph);
  }
};
var STYPES = [
  ['Speed', '#3aa8ff'],
  ['Stamina', '#ff6b5a'],
  ['Power', '#ffa21f'],
  ['Guts', '#ff5fa2'],
  ['Wit', '#33d395'],
  ['Pal', '#ffc928'],
  ['Group', '#8bd447'],
];
var STYPE_GT = {
  speed: 'Speed',
  stamina: 'Stamina',
  power: 'Power',
  guts: 'Guts',
  intelligence: 'Wit',
  friend: 'Pal',
  group: 'Group',
};
function tyIdx(t) {
  for (var i = 0; i < STYPES.length; i++) if (STYPES[i][0] == t) return i;
  return -1;
}
function tyIco(t, cls) {
  var i = tyIdx(t);
  return i < 0
    ? ''
    : '<img class="' +
        (cls || 'tyi') +
        '" src="' +
        GT +
        'icons/utx_ico_obtain_0' +
        i +
        '.png" alt="' +
        t +
        '" title="' +
        T(t) +
        '" onerror="this.remove()">';
}
var SPT = null;
function lbInner(lb) {
  var h = '';
  for (var i = 0; i < 4; i++) h += '<i' + (i < (lb || 0) ? ' class="on"' : '') + '></i>';
  return h;
}
async function spTypes() {
  /* điền Loại '?' (thẻ JP chưa ra Global) từ GameTora, cache 7 ngày */
  if (SPT) return SPT;
  try {
    var c = JSON.parse(localStorage.getItem('oishi-spt') || 'null');
    if (c && Date.now() - c.t < 7 * 864e5) return (SPT = c.m);
  } catch (e) {}
  try {
    var mf = await fetch('https://gametora.com/data/manifests/umamusume.json').then(function (r) {
      return r.json();
    });
    var j = await fetch('https://gametora.com/data/umamusume/support-cards.' + mf['support-cards'] + '.json').then(
      function (r) {
        return r.json();
      },
    );
    SPT = {};
    j.forEach(function (x) {
      if (STYPE_GT[x.type]) SPT[x.support_id] = STYPE_GT[x.type];
    });
    try {
      localStorage.setItem('oishi-spt', JSON.stringify({ t: Date.now(), m: SPT }));
    } catch (e) {}
  } catch (e) {
    SPT = {};
  }
  return SPT;
}
function spFixTypes() {
  if (
    !M.SP.some(function (x) {
      return tyIdx(x.type) < 0;
    })
  )
    return;
  spTypes().then(function (m) {
    var ch = 0;
    M.SP.forEach(function (x) {
      if (tyIdx(x.type) < 0 && m[x.id]) {
        x.type = m[x.id];
        ch = 1;
      }
    });
    if (ch && PAGE == 'collection') renderColl();
  });
}
function ordn(r) {
  r = +r;
  if (LANG == 'vi') return X('', 'Hạng ') + r;
  var t = r % 100,
    u = r % 10;
  return r + (t > 10 && t < 14 ? 'th' : u == 1 ? 'st' : u == 2 ? 'nd' : u == 3 ? 'rd' : 'th');
}
function umaImg(n) {
  if (!n) return '';
  var id = M.dispId[n] || M.charId[String(n).replace(/\s*\[.*$/, '')];
  return id
    ? fr(id, '<img src="' + cardSrc(id) + '" alt="" onerror="imgFb(this)">', 'rd')
    : '<img alt="" style="visibility:hidden">';
}

/* ===== Ô chọn Uma có gợi ý (Log trên PC và điện thoại) =====
   Thay cho <datalist> (phải gõ đúng tên mới hiện): gõ vài chữ bất kỳ (tên, tên trang phục, biệt danh, chữ viết tắt)
   là hiện danh sách có ảnh; Uma đã có lên trước. Ô nào có list="nhUmaMe" / "nhUmaAll" đều tự dùng ô này.
   Nguồn: window.umaPickSrc(kind) -> [{n, id, own}] ; mặc định lấy từ M.U (dashboard), trang điện thoại tự gán. */
(function () {
  if (typeof document == 'undefined' || window.__umaPick) return;
  window.__umaPick = 1;
  var ALIAS = {
    'special week': 'spe spechan', 'mejiro mcqueen': 'mac macqueen', 'tokai teio': 'teio', 'gold ship': 'golshi', 'symboli rudolf': 'rudolf kaichou kaicho',
    'agnes digital': 'digi digitan', 'agnes tachyon': 'tachyon', 'haru urara': 'urara', 'rice shower': 'rice', 'kitasan black': 'kita kitachan', 'satono diamond': 'dia',
    'smart falcon': 'falco', 'daiwa scarlet': 'scarlet', 'nice nature': 'neichan nature', 'el condor pasa': 'el condor', 'grass wonder': 'grass', 't m opera o': 'opera',
    'mihono bourbon': 'bourbon', 'super creek': 'creek', 'oguri cap': 'oguri', 'silence suzuka': 'suzuka', 'maruzensky': 'maru', 'manhattan cafe': 'cafe',
    'seiun sky': 'unsuke sky', 'king halo': 'king', 'twin turbo': 'turbo', 'matikanefukukitaru': 'fuku fukukitaru', 'curren chan': 'curren', 'air groove': 'groove',
  };
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function subseq(q, s) {
    for (var i = 0, j = 0; i < s.length && j < q.length; i++) if (s[i] == q[j]) j++;
    return j == q.length;
  }
  function defSrc() {
    var M_ = typeof M != 'undefined' ? M : null;
    return M_ && M_.U ? M_.U.map(function (u) { return { n: u.n, id: u.id, own: !!u.own }; }) : [];
  }
  var cache = {}, box = null, cur = null, items = [], hi = 0;
  function list(kind) {
    var src = (window.umaPickSrc || defSrc)(kind) || [];
    if (kind == 'me') src = src.filter(function (u) { return u.own; });
    var key = kind + '|' + src.length + '|' + (src[0] && src[0].n);
    if (cache.k != key)
      cache = {
        k: key,
        v: src.map(function (u) {
          var c = String(u.n).replace(/\s*\[.*$/, ''), o = (String(u.n).match(/\[(.*)\]/) || [])[1] || '';
          var k = norm(c) + ' ' + norm(o) + ' ' + (ALIAS[norm(c)] || '');
          return { n: u.n, id: u.id, own: u.own, c: c, o: o, k: k.trim(), ini: k.split(' ').map(function (w) { return w[0] || ''; }).join('') };
        }),
      };
    return cache.v;
  }
  function score(q, it) {
    if (!q) return it.own ? 2 : 1;
    var words = it.k.split(' '), s = 0, flat = it.k.replace(/ /g, '');
    var qt = q.split(' ');
    for (var i = 0; i < qt.length; i++) {
      var t = qt[i];
      if (words.some(function (w) { return w.indexOf(t) == 0; })) s += 4;
      else if (it.k.indexOf(t) >= 0) s += 3;
      else if (t.length >= 2 && it.ini.indexOf(t) == 0) s += 3;
      else if (t.length >= 3 && subseq(t, flat)) s += 1;
      else return 0;
    }
    if (it.k.indexOf(q) == 0) s += 2;
    return s + (it.own ? 0.5 : 0);
  }
  function esc_(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function img(id) {
    return id ? 'https://gametora.com/images/umamusume/characters/chara_stand_' + String(id).slice(0, 4) + '_' + id + '.png' : '';
  }
  function place() {
    if (!box || !cur) return;
    var r = cur.getBoundingClientRect(), w = Math.max(r.width, 260), vh = window.innerHeight;
    var below = vh - r.bottom - 8, up = below < 200 && r.top > below;
    box.style.width = Math.min(w, window.innerWidth - 16) + 'px';
    box.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    box.style.maxHeight = Math.max(150, Math.min(300, (up ? r.top : below) - 8)) + 'px';
    box.style.top = up ? '' : r.bottom + 4 + 'px';
    box.style.bottom = up ? vh - r.top + 4 + 'px' : '';
  }
  function show() {
    if (!cur) return;
    var q = norm(cur.value), all = list(cur.dataset.umaKind);
    items = all
      .map(function (it) { return [score(q, it), it]; })
      .filter(function (x) { return x[0] > 0; });
    /* khớp đầu chữ / chuỗi con thì bỏ các kết quả chỉ khớp lỏng (ký tự rải rác) */
    var top = items.reduce(function (m, x) { return Math.max(m, x[0]); }, 0);
    items = items
      .filter(function (x) { return top < 3 || x[0] >= 3; })
      .sort(function (a, b) { return b[0] - a[0] || (a[1].n < b[1].n ? -1 : 1); })
      .slice(0, 40)
      .map(function (x) { return x[1]; });
    if (!box) {
      box = document.createElement('div');
      box.id = 'umaPick';
      box.setAttribute('role', 'listbox');
      document.body.appendChild(box);
      box.addEventListener('mousedown', function (e) { e.preventDefault(); });
      box.addEventListener('click', function (e) {
        var o = e.target.closest('[data-i]');
        if (o) pick(+o.dataset.i);
      });
    }
    hi = 0;
    box.innerHTML = items.length
      ? items.map(function (it, i) {
          return '<div class="up-o' + (i == hi ? ' on' : '') + '" role="option" data-i="' + i + '"><span class="up-i">' + (it.id ? '<img src="' + img(it.id) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : '') + '</span><span class="up-t"><b>' + esc_(it.c) + '</b>' + (it.o ? '<small>' + esc_(it.o) + '</small>' : '') + '</span>' + (it.own && cur.dataset.umaKind != 'me' ? '<i class="up-own">✓</i>' : '') + '</div>';
        }).join('')
      : '<div class="up-no">' + (all.length ? 'No match' : 'No Uma list yet') + '</div>';
    box.hidden = false;
    place();
  }
  function hide() {
    if (box) box.hidden = true;
  }
  function pick(i) {
    var it = items[i];
    if (!it || !cur) return;
    cur.value = it.n;
    cur.dispatchEvent(new Event('input', { bubbles: true }));
    cur.dispatchEvent(new Event('change', { bubbles: true }));
    hide();
  }
  function mark() {
    [].forEach.call(box.querySelectorAll('.up-o'), function (o, i) { o.classList.toggle('on', i == hi); });
    var o = box.querySelector('.up-o.on');
    if (o) o.scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('focusin', function (e) {
    var t = e.target, l = t && t.getAttribute && t.getAttribute('list');
    if (l == 'nhUmaMe' || l == 'nhUmaAll') {
      t.dataset.umaKind = l == 'nhUmaMe' ? 'me' : 'all';
      t.removeAttribute('list');
      t.setAttribute('autocomplete', 'off');
    }
    if (t && t.dataset && t.dataset.umaKind) {
      cur = t;
      show();
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target == cur && e.isTrusted) show();
  });
  document.addEventListener('focusout', function (e) {
    if (e.target == cur) setTimeout(function () { if (document.activeElement != cur) { hide(); cur = null; } }, 120);
  });
  document.addEventListener('keydown', function (e) {
    if (e.target != cur || !box || box.hidden) return;
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
      e.preventDefault();
      hi = Math.max(0, Math.min(items.length - 1, hi + (e.key == 'ArrowDown' ? 1 : -1)));
      mark();
    } else if (e.key == 'Enter' && items.length && norm(cur.value) != norm(items[hi].n)) {
      e.preventDefault();
      pick(hi);
    } else if (e.key == 'Escape') hide();
  });
  window.addEventListener('scroll', function () { if (box && !box.hidden) place(); }, true);
  window.addEventListener('resize', function () { if (box && !box.hidden) place(); });
})();

/* ===== Sân khấu kiểu winning live: ảnh 3D toàn thân chính thức theo từng trang phục (GameTora render, 768x1024), chân chạm sàn =====
   Mọi ảnh render cùng khung: đầu tai ở y=62, bàn chân ở y=962 trên 1024 -> CSS kéo ảnh xuống 62/900 chiều cao hình để chân chạm sàn.
   (Chibi trong game chỉ 256px nên bị mờ; người dùng chọn ảnh 3D ngày 14/12.)
   Lỗi ảnh -> ảnh bán thân (cardSrc) cũng đặt sát sàn. Chỉ dùng trên PC. */
function chibiSrc(id) {
  return 'https://media.gametora.com/umamusume/characters/render/trainee/idle/' + id + '.png';
}
window.chibiFb = function (im) {
  im.onerror = function () {
    this.onerror = null;
    this.style.visibility = 'hidden';
  };
  var f = im.closest('.sg-f');
  if (f) f.classList.add('bust');
  im.src = cardSrc(+im.dataset.id);
};
/* f = {id (card id trang phục), cap (html dưới chân), tip, attr, win (dáng cười)} */
function stageFig(f, cls) {
  return (
    '<figure class="sg-f ' + (cls || '') + '"' + (f.attr || '') + (f.tip ? ' title="' + esc(f.tip) + '"' : '') + '>' +
    '<div class="sg-im"><img alt="" decoding="async" data-id="' + f.id + '" src="' + chibiSrc(f.id, f.win) + '" onerror="chibiFb(this)"></div>' +
    '<figcaption>' + f.cap + '</figcaption></figure>'
  );
}
/* xếp như winning live: hạng 1 ở giữa, hạng 2 bên trái, hạng 3 bên phải, rồi xen kẽ ra ngoài */
function stageOrder(list) {
  var L = [],
    R = [];
  list.slice(1).forEach(function (f, i) {
    (i % 2 ? R : L).push(f);
  });
  return L.reverse().concat(list.length ? [list[0]] : [], R);
}
/* Trang Home: hero số carat, KPI, thẻ "Next pull", "Coming up" 30 ngày, "What's new in Oishi". */
'use strict';

function sparkBar() {
  var n = pullsOf(M.today.bal),
    f = Math.min(1, n / 200);
  return (
    '<div class="spark"><div class="t"><span>' +
    X('≈ ' + n + ' pulls from carats', '≈ ' + n + ' lượt từ carat') +
    '</span><span>' +
    (n >= 200
      ? X('Spark ready', 'Đủ 1 spark')
      : X(200 - n + ' to a spark (200)', 'Thiếu ' + (200 - n) + ' lượt tới spark')) +
    '</span></div><div class="kbar"><i style="width:' +
    Math.round(f * 100) +
    '%"></i></div></div>'
  );
}
function hero() {
  var tr =
      D.tblSoCarat.filter(function (r) {
        return num(r['Ngày']) == M.today.d;
      })[0] || {},
    n = M.next;
  $('hero').innerHTML =
    '<div class="lanes"></div><i class="st a"></i><i class="st b"></i><i class="st c"></i><img class="ag" src="https://media.gametora.com/umamusume/characters/render/trainee/idle/101901.png" alt="" onerror="this.remove()">' +
    '<div class="k">' +
    X('Carats today (projected)', 'Carat hôm nay (dự báo)') +
    '</div><div class="v"><img src="https://umamusu.wiki/w/images/6/6d/Jewel_GameIcon.png" alt="" onerror="this.remove()">' +
    N(M.today.bal) +
    '</div>' +
    '<div class="tix"><span><b>' +
    N(num(tr['Ticket Uma còn'])) +
    '</b> ' +
    X('uma tickets', 'ticket Uma') +
    '</span><span><b>' +
    N(num(tr['Ticket Support còn'])) +
    '</b> ' +
    X('support tickets', 'ticket Support') +
    '</span></div>' +
    sparkBar() +
    '<div class="hi2">' +
    (n
      ? '<span>' + X('Next pull', 'Pull kế tiếp') + ': <b>' + esc(bnName(n)) + '</b> · ' + fdy(n.ntx) + '</span>'
      : '') +
    '<span>' +
    X('Ranks', 'Hạng') +
    ': CM ' +
    esc(D.ranks.CM || '—') +
    ' · LoH ' +
    esc(D.ranks.LoH || '—') +
    ' · Club ' +
    esc(D.ranks.Club || '—') +
    ' · TT ' +
    esc(D.ranks.TT || '—') +
    '</span></div>';
}
function kpis() {
  var P = M.pulls.filter(function (p) {
      return p.ntx <= TODAY + 183;
    }),
    last = P.slice().sort(function (a, b) {
      return Math.max.apply(null, a.ev) - Math.max.apply(null, b.ev);
    })[P.length - 1],
    lastD = last ? Math.max.apply(null, last.ev) : null,
    leftC = last ? last.after : M.today.bal;
  var prev = M.S.filter(function (r) {
      return r.d > TODAY - 30 && r.d <= TODAY;
    }),
    thuPrev = prev.reduce(function (a, r) {
      return a + r.thu;
    }, 0);
  var dIn = M.low ? M.low.d - TODAY : 0;
  var k = [
    [
      X('Projected income · 30 days', 'Thu 30 ngày tới'),
      N(M.thu30),
      X('About ', 'Trung bình ') +
        N(M.avg30) +
        X(' a day', ' / ngày') +
        (prev.length
          ? '<br>' +
            (delta(M.thu30 - thuPrev, X('vs last 30 days', 'so với 30 ngày qua')) ||
              X('Same as last 30 days', 'Bằng 30 ngày qua'))
          : ''),
      '',
      '',
      null,
    ],
    [
      X('Lowest balance · 6 months', 'Thấp nhất 6 tháng'),
      M.low ? N(M.low.bal) + gradeB(M.low.bal) : '—',
      M.low
        ? (dIn == 0
            ? X('Today', 'Hôm nay')
            : X('On ' + fdy(M.low.d) + ' · in ' + dIn + ' days', fdy(M.low.d) + ' · còn ' + dIn + ' ngày')) +
          '<br>' +
          X('≈ ' + pullsOf(M.low.bal) + ' pulls of buffer', '≈ ' + pullsOf(M.low.bal) + ' lượt dự phòng')
        : '',
      '',
      M.low && M.low.bal < 10000 ? 'y' : '',
      M.low ? Math.min(1, Math.max(0, M.low.bal) / 30000) : null,
    ],
    [
      X('Balance after planned pulls', 'Còn dư sau kế hoạch'),
      N(leftC) + gradeB(leftC),
      (last
        ? X('After the last pull, ' + fdy(lastD), 'Sau lần pull ' + fdy(lastD)) +
          ' · ' +
          P.length +
          X(P.length == 1 ? ' pull planned' : ' pulls planned', ' lần pull')
        : X('No pulls planned', 'Chưa đánh Pull')) +
        '<br>' +
        X('≈ ' + pullsOf(leftC) + ' pulls left', '≈ còn ' + pullsOf(leftC) + ' lượt'),
      '',
      leftC < 0 ? 'r' : 'g',
      Math.min(1, Math.max(0, leftC) / 30000),
    ],
    [
      X('Runs out of carats', 'Âm carat'),
      M.neg ? fdy(M.neg.d) : X('Never', 'Không'),
      M.neg
        ? X(
            'In ' + (M.neg.d - TODAY) + ' days if the current plan is kept',
            'Còn ' + (M.neg.d - TODAY) + ' ngày nếu giữ kế hoạch',
          )
        : X('Not within the forecast', 'Trong toàn bộ sổ carat'),
      '',
      M.neg ? 'r' : 'g',
      null,
    ],
  ];
  $('kpis').innerHTML = k
    .map(function (x) {
      return (
        '<div class="kpi ' +
        x[3] +
        '"><div class="k">' +
        x[0] +
        '</div><div class="v ' +
        x[4] +
        '">' +
        x[1] +
        '</div><div class="s">' +
        x[2] +
        '</div>' +
        (x[5] != null
          ? '<div class="kbar" title="' +
            X('Share of one spark (30,000 carats)', 'So với 1 spark (30,000 carat)') +
            '"><i style="width:' +
            Math.round(x[5] * 100) +
            '%"></i></div>'
          : '') +
        '</div>'
      );
    })
    .join('');
}
function whatsNew() {
  var V2 = {},
    order = [];
  (D.tblChangelog || []).forEach(function (r) {
    var v = String(r['Phiên bản'] || '').trim();
    if (!v) return;
    if (!V2[v]) {
      V2[v] = { v: v, d: num(r['Ngày']), add: [], fix: [], en: '' };
      order.push(v);
    }
    var t = String(r['Loại'] || ''),
      x = { t: String(r['Nội dung'] || ''), s: String(r['Sheet'] || '') };
    (/^Thêm/.test(t) ? V2[v].add : V2[v].fix).push(x);
    if (!V2[v].en && (r['Title EN'] || r['Tiêu đề EN'])) V2[v].en = String(r['Title EN'] || r['Tiêu đề EN']);
  });
  var vs = order
    .map(function (k) {
      return V2[k];
    })
    .sort(function (a, b) {
      var pa = a.v.replace(/^v/, '').split('.').map(Number),
        pb = b.v.replace(/^v/, '').split('.').map(Number);
      return pb[0] - pa[0] || (pb[1] || 0) - (pa[1] || 0);
    });
  if (!vs.length) {
    $('whatsnew').innerHTML = '<p class="mut">' + X('No Changelog rows yet.', 'Chưa có dòng Changelog.') + '</p>';
    return;
  }
  var li = function (a) {
    return a
      .map(function (x) {
        return '<li>' + esc(x.t) + (x.s ? ' <span class="sh">' + esc(x.s) + '</span>' : '') + '</li>';
      })
      .join('');
  };
  if (LANG != 'vi') {
    /* Tiếng Anh: mỗi phiên bản một dòng, chỉ tiêu đề ngắn (chi tiết tiếng Việt xem ở chế độ VI hoặc sheet Changelog) */
    $('whatsnew').innerHTML =
      '<div class="wn wn-en">' +
      vs
        .slice(0, 4)
        .map(function (o) {
          var en = o.en || (typeof WN_EN != 'undefined' && WN_EN[o.v]) || 'Data file update';
          return (
            '<div class="wv"><div class="wsum"><span class="vb">' + esc(o.v) + '</span><span class="hd">' + esc(en) +
            '</span><span class="cnt">' +
            (o.add.length ? '<span class="n">' + o.add.length + ' new</span>' : '') +
            (o.fix.length ? '<span class="f">' + o.fix.length + ' fixed</span>' : '') +
            '</span><span class="d">' + (o.d ? fd(o.d) : '') + '</span></div></div>'
          );
        })
        .join('') +
      '</div>';
    return;
  }
  $('whatsnew').innerHTML =
    '<div class="wn">' +
    vs
      .slice(0, 4)
      .map(function (o, i) {
        var head = (o.add[0] || o.fix[0] || {}).t || '';
        return (
          '<details class="wv"' +
          (i == 0 ? ' open' : '') +
          '><summary><span class="vb">' +
          esc(o.v) +
          '</span><span class="hd">' +
          esc(head) +
          '</span><span class="cnt">' +
          (o.add.length ? '<span class="n">' + o.add.length + ' ' + X('new', 'mới') + '</span>' : '') +
          (o.fix.length ? '<span class="f">' + o.fix.length + ' ' + X('fixed', 'sửa') + '</span>' : '') +
          '</span><span class="d">' +
          (o.d ? fd(o.d) : '') +
          '</span></summary>' +
          '<div class="wb">' +
          (o.add.length ? '<div><h4>' + X('New', 'Thêm mới') + '</h4><ul>' + li(o.add) + '</ul></div>' : '') +
          (o.fix.length ? '<div><h4>' + X('Fixed', 'Sửa') + '</h4><ul>' + li(o.fix) + '</ul></div>' : '') +
          '</div></details>'
        );
      })
      .join('') +
    '</div>';
}
var CHIBI = 'https://media.gametora.com/umamusume/characters/chibi/',
  JEWEL = 'https://umamusu.wiki/w/images/6/6d/Jewel_GameIcon.png';
function renderPullCard() {
  var p = M.next,
    el = $('pullCard');
  if (!p) {
    el.innerHTML =
      '<h2><span>' +
      T('Pull kế tiếp') +
      '</span></h2><p class="mute">' +
      T('Chưa có banner Pull nào sắp tới. Đánh "Pull" bằng nút Log hoặc ở sheet Kế hoạch pull.') +
      '</p>';
    return;
  }
  var tg = p.c.filter(function (c) {
    return c.tgt;
  });
  if (!tg.length) tg = p.c;
  var main = tg[0] || {},
    title = p.t == 'S' ? M.supName[main.id] || main.n : M.umaName[main.id] || main.n;
  var a = M.prevPull,
    b = p.ntx,
    span = Math.max(1, b - a),
    pos = Math.max(0, Math.min(1, (TODAY - a) / span));
  function pc(d) {
    return (Math.max(0, Math.min(1, (d - a) / span)) * 100).toFixed(1);
  }
  var poles = [30, 20, 10]
    .filter(function (n) {
      return b - n > a && b - n > TODAY - 400;
    })
    .map(function (n, i) {
      return (
        '<div class="pole" style="left:' + pc(b - n) + '%"><b>' + (i == 0 ? T('{n} ngày', { n: n }) : n) + '</b></div>'
      );
    })
    .join('');
  var rest = p.after,
    gg = grade(rest);
  el.innerHTML =
    '<h2><span>' +
    T('Pull kế tiếp') +
    '</span><span class="tag">' +
    T('Còn {n} ngày', { n: b - TODAY }) +
    '</span></h2>' +
    '<div class="pcard"><div class="art"' +
    (p.g ? '' : '') +
    '>' +
    cardImg(main.id, '', '', 1) +
    (main.pl ? '<span class="r">' + esc(String(main.pl).split(' ')[0]) + '</span>' : '') +
    '</div><div>' +
    '<div class="t1">' +
    esc(String(title || bnName(p)).replace(/ #\d+$/, '')) +
    '</div>' +
    '<div class="t2"><span class="nw">' +
    T(p.t == 'U' ? 'Banner Uma ' : 'Banner Support ') +
    '</span> · ' +
    range(p.s, p.e) +
    (p.lp ? ' · <span class="nw">' + T('Pity {n} lượt', { n: N(p.lp) }) + '</span>' : '') +
    '</div>' +
    '<span class="gate"><span class="n" style="background:var(--pink);color:#fff">P</span>' +
    T('Đã đánh Pull') +
    '</span>' +
    (tg.length > 1
      ? tg
          .slice(1)
          .map(function (c) {
            return '<span class="gate">' + esc(c.n) + '</span>';
          })
          .join('')
      : '') +
    (p.nr ? '<span class="gate">' + T(p.nr) + '</span>' : '') +
    '</div></div>' +
    '<div class="legend st3"><div><small>' +
    T('Số dư trước pull') +
    '</small><b class="num" style="color:var(--turf)"><img class="ci" src="' +
    JEWEL +
    '" alt="">' +
    N(p.before) +
    '</b></div><div><small>' +
    T('Chi') +
    '</small><b class="num">' +
    N(p.cost) +
    '</b></div><div><small>' +
    X('Left', 'Còn') +
    '</small><b class="num" style="color:' +
    (rest != null && rest < 10000 ? 'var(--gold)' : 'var(--turf)') +
    '">' +
    N(rest) +
    ' <span class="grade ' +
    gg[0] +
    '" style="width:22px;height:22px;font-size:13px">' +
    gg[1] +
    '</span></b></div></div>';
}
function renderSoon() {
  var L = [],
    end = TODAY + 30;
  M.pev.forEach(function (e) {
    if (e.d > end) return;
    var p = e.p,
      t =
        p.c.filter(function (c) {
          return c.tgt && c.id;
        })[0] ||
        p.c.filter(function (c) {
          return c.id;
        })[0];
    L.push({
      d: e.d,
      cls: 'pull',
      th: t ? '<img src="' + cardSrc(t.id) + '" alt="" onerror="this.remove()">' : '',
      t: '<span class="pill p-pull">PULL</span>' + esc(bnName(p)),
      s:
        (p.t == 'U' ? 'Umamusume' : 'Support Cards') +
        ' · ' +
        (p.cost != null ? '−' + N(p.cost) + X(' carats', ' carat') : '') +
        (p.ev.length > 1 ? X(' · split over 2 days', ' · chia 2 ngày') : ''),
      c: until(e.d, e.d),
    });
  });
  M.B.forEach(function (b) {
    if (!(b.free > 0) || b.s < TODAY || b.s > end) return;
    var t = b.c.filter(function (c) {
      return c.id;
    })[0];
    L.push({
      d: b.s,
      cls: '',
      th: t ? '<img src="' + cardSrc(t.id) + '" alt="" onerror="this.remove()">' : '',
      t: '<span class="tag fr">' + N(b.free) + X(' free pulls', ' lượt miễn phí') + '</span>' + esc(bnName(b)),
      s: (b.t == 'U' ? 'Umamusume' : 'Support Cards') + ' · ' + span(b.s, b.e),
      c: until(b.s, b.e),
    });
  });
  D.tblCM.forEach(function (r) {
    var s = num(r['Bắt đầu (Global)']),
      e = num(r['Kết thúc (Global)']);
    if (!s || e < TODAY || s - 3 > end) return;
    var sc = cmSched(r);
    L.push({
      d: Math.max(TODAY, s - 3),
      cls: '',
      w: 1,
      th: '<img src="' + UC + 'champions_meetings/cm-' + r['CM'] + '.png" alt="" onerror="this.remove()">',
      t: '<span class="tag cm">CM</span>Champions Meeting ' + r['CM'] + ' · ' + esc(r['Cup'] || ''),
      s: sc
        ? X('Registration ', 'Mở đăng ký ') +
          fd(Math.floor(sc[0][1] + 1e-9)) +
          ' · Finals ' +
          fd(Math.floor(sc[4][1] + 1e-9))
        : span(s, e),
      c: until(sc ? Math.floor(sc[0][1] + 1e-9) : s, e),
    });
  });
  D.tblLoH.forEach(function (r) {
    var s = num(r['Bắt đầu (Global)']),
      e = num(r['Kết thúc (Global)']);
    if (!s || e < TODAY || s > end) return;
    L.push({
      d: Math.max(TODAY, s),
      cls: '',
      th: '',
      t: '<span class="tag loh">LoH</span>League of Heroes ' + r['LoH'],
      s: [r['Trường đua'], r['Mặt sân'], r['Cự ly'], r['Mét'] ? N(r['Mét']) + 'm' : ''].filter(Boolean).join(' · '),
      c: until(s, e),
    });
  });
  L.sort(function (a, b) {
    return a.d - b.d;
  });
  $('soon').innerHTML = L.length
    ? '<div class="soon">' +
      L.slice(0, 10)
        .map(function (x) {
          return (
            '<div class="si ' +
            x.cls +
            '">' +
            dayBox(x.d) +
            '<div class="th' +
            (x.w ? ' wide' : '') +
            '">' +
            x.th +
            '</div><div><div class="t">' +
            x.t +
            '</div><div class="d">' +
            x.s +
            '</div></div>' +
            x.c +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    : '<p class="mut">' + X('Nothing in the next 30 days.', 'Không có gì trong 30 ngày tới.') + '</p>';
}
/* Trang Banners: dòng thời gian banner theo ngày bắt đầu, panel Uma/Support, sự kiện cùng kỳ. */
'use strict';

function autoGmap() {
  if (!M || !M.B) return;
  var need = M.B.filter(function (b) {
    return (
      !b.g &&
      b.c.some(function (c) {
        return c.id;
      })
    );
  });
  if (!need.length) return;
  gtBanners().then(function (C) {
    var ch = 0;
    need.forEach(function (b) {
      var id = gPick(
        C,
        num(b.s),
        b.c
          .map(function (c) {
            return c.id;
          })
          .filter(Boolean),
      );
      if (id) {
        b.g = id;
        ch++;
      }
    });
    if (ch) renderBanners();
  });
}
var bnF = 'all',
  bnMore = false;
var UC = 'https://umacalculatorimages.nyc3.cdn.digitaloceanspaces.com/';
var DOT_IMG = {
  '0.5th Anniversary': 'anniversary_events/0.5th_anni.jpg',
  '1st Anniversary': 'anniversary_events/1.0st_anni.jpg',
  '1.5th Anniversary': 'anniversary_events/HN3auurbIAAx41V.jfif',
  '2nd Anniversary': 'anniversary_events/2.0nd_anni.jpg',
  '2.5th Anniversary': 'anniversary_events/2.5th_anni.jpg',
  '3rd Anniversary': 'anniversary_events/3.0rd_anni.jpg',
  '3.5th Anniversary': 'anniversary_events/3.5th_anni.jpg',
  '4th Anniversary': 'anniversary_events/4.0th_anni.jpg',
  '4.5th Anniversary': 'anniversary_events/4.5th_anni.jpg',
  '5th Anniversary': 'anniversary_events/5.0th_anni.jpg',
  '5.5th Anniversary': 'anniversary_events/5.5th_anni.jpg',
};
function thumbs(b) {
  return (
    '<div class="thumbs">' +
    b.c
      .map(function (c) {
        return c.id;
      })
      .filter(Boolean)
      .slice(0, 4)
      .map(function (id) {
        return '<img loading="lazy" src="' + cardSrc(id) + '" alt="" onerror="this.style.visibility=\'hidden\'">';
      })
      .join('') +
    '</div>'
  );
}
function bimg(b) {
  if (!b.g) return '<div class="bimg">' + thumbs(b) + '</div>';
  return (
    '<div class="bimg" data-fb="' +
    b.k +
    '"><img loading="lazy" alt="" src="' +
    GT +
    'en/gacha/img_bnr_gacha_' +
    b.g +
    '.png" onerror="bimgErr(this)"></div>'
  );
}
function bimgErr(i) {
  /* Không lùi về ảnh /gacha/ bản Nhật (có chữ Nhật): thiếu ảnh Global thì hiện chân dung */
  var box = i.parentNode,
    b = M.B.filter(function (x) {
      return x.k == box.dataset.fb;
    })[0];
  box.innerHTML = b ? thumbs(b) : '';
}
function side(b) {
  var st = b.pull ? ['p-pull', 'PULL'] : ['p-skip', X('Skip', 'Bỏ qua')];
  var pi = [];
  if (b.pull && b.lp > 0) {
    pi.push(N(b.lp) + X(' pulls', ' lượt'));
    if (b.sure != null) pi.push(b.sure + X(' guaranteed', ' bản chắc chắn'));
    if (b.mlb != null) pi.push(X('MLB chance ', 'Khả năng MLB ') + odds(b.mlb));
    else if (b.p1 != null) pi.push(X('Extra copy ', 'Thêm bản ') + odds(b.p1));
  }
  return (
    '<div class="side' +
    (b.pull ? ' pull' : '') +
    '"><div class="lab">' +
    (b.t == 'U' ? X('Featured Umamusume', 'Uma rate-up') : X('Featured Support Cards', 'Support rate-up')) +
    '</div><div class="sr">' +
    bimg(b) +
    '<div class="sx"><div class="n">' +
    esc(bnName(b)) +
    '</div><div class="m"><span class="pill ' +
    st[0] +
    '">' +
    st[1] +
    '</span>' +
    (b.nr ? '<span class="tag">' + esc(V(b.nr)) + '</span>' : '') +
    (b.free > 0 ? '<span class="tag fr">' + N(b.free) + X(' free pulls', ' lượt miễn phí') + '</span>' : '') +
    '</div>' +
    (pi.length ? '<div class="pi">' + pi.join(' · ') + '</div>' : '') +
    '</div></div></div>'
  );
}
function cardTy(id) {
  var x = M.SP.filter(function (y) {
    return y.id == id;
  })[0];
  return x || null;
}
function evList(d0, d1) {
  return (D.tblEvent || [])
    .map(function (r) {
      var d = num(r['Bắt đầu']);
      return {
        d: d,
        n: r['Event'],
        c: (num(r['Carat nhận ngay']) || 0) + (num(r['Carat trong event']) || 0),
        tu: num(r['Ticket Uma']) || 0,
        ts: num(r['Ticket Support']) || 0,
        est: r['Nguồn ngày'] == 'Dự kiến',
      };
    })
    .filter(function (e) {
      return e.d != null && e.d >= d0 && e.d < d1 && (e.c || e.tu || e.ts);
    })
    .sort(function (a, b) {
      return a.d - b.d || b.c - a.c;
    });
}
function evRows(d0, d1) {
  var E = evList(d0, d1);
  if (!E.length) return '';
  var SE = typeof UCM != 'undefined' ? UCM.SE : {},
    big = E.filter(function (e) {
      return SE[e.n] && (SE[e.n][0] || SE[e.n][1]);
    }),
    small = E.filter(function (e) {
      return big.indexOf(e) < 0;
    });
  var tc = E.reduce(function (a, e) {
      return a + e.c;
    }, 0),
    tu = E.reduce(function (a, e) {
      return a + e.tu;
    }, 0),
    ts = E.reduce(function (a, e) {
      return a + e.ts;
    }, 0),
    lim = 5;
  var rw = function (c, u, s_) {
    return (
      '<span class="rw">' +
      (c ? '<i><img src="' + JEWEL + '" alt="">' + N(c) + '</i>' : '') +
      (u ? '<i class="tu">' + X('Uma ticket', 'Vé Uma') + ' ×' + u + '</i>' : '') +
      (s_ ? '<i class="ts">' + X('Support ticket', 'Vé Support') + ' ×' + s_ + '</i>' : '') +
      '</span>'
    );
  };
  var bigRow = function (e) {
    var x = SE[e.n],
      lg = x[0] ? UC + (x[0].indexOf('/') > 0 ? x[0] : 'story_events/' + x[0]) : '',
      ids = x[1] ? x[1].split(',').map(Number) : [];
    return (
      '<div class="sev"><div class="slg">' +
      (lg ? '<img loading="lazy" alt="" src="' + lg + '" onerror="this.remove()">' : '') +
      '</div><div class="sb"><div class="stt">' +
      esc(e.n) +
      (e.est
        ? ' ' +
          conf(
            'e',
            X(
              'Event not announced yet; date estimated from the JP schedule',
              'Event chưa công bố; ngày ước tính theo lịch JP',
            ),
          )
        : '') +
      '</div><div class="sdd">' +
      fdy(e.d) +
      '</div>' +
      rw(e.c, e.tu, e.ts) +
      '</div>' +
      (ids.length
        ? '<div class="sf"><span class="lab">' +
          X('Free SSR', 'SSR miễn phí') +
          '</span><div class="sfc">' +
          ids
            .map(function (id) {
              var x =
                M.SP.filter(function (y) {
                  return y.id == id;
                })[0] || {};
              return saSup({ id: id, n: x.c || x.n || '', own: x.own ? 'Có' : '' });
            })
            .join('') +
          '</div></div>'
        : '') +
      '</div>'
    );
  };
  return (
    '<div class="evs"><div class="lab">' +
    X('Events & rewards this period', 'Event & phần thưởng trong đợt') +
    '<span>' +
    X('Total', 'Tổng') +
    ' ' +
    N(tc) +
    X(' carats', ' carat') +
    (tu ? ' · ' + tu + X(' Uma tickets', ' vé Uma') : '') +
    (ts ? ' · ' + ts + X(' Support tickets', ' vé Support') : '') +
    '</span></div>' +
    big.map(bigRow).join('') +
    small
      .slice(0, lim)
      .map(function (e) {
        return (
          '<div class="er"><span class="d">' +
          fd(e.d) +
          '</span><span class="n">' +
          esc(e.n) +
          (e.est
            ? ' ' +
              conf(
                'e',
                X(
                  'Event not announced yet; date estimated from the JP schedule',
                  'Event chưa công bố; ngày ước tính theo lịch JP',
                ),
              )
            : '') +
          '</span>' +
          rw(e.c, e.tu, e.ts) +
          '</div>'
        );
      })
      .join('') +
    (small.length > lim
      ? '<div class="mr">' +
        X(
          '+ ' + (small.length - lim) + ' more rewards (see the Thu nhập event sheet)',
          '+ ' + (small.length - lim) + ' phần thưởng khác (xem sheet Thu nhập event)',
        ) +
        '</div>'
      : '') +
    '</div>'
  );
}
function ucArt(id) {
  var v = typeof UCM != 'undefined' && UCM.BT[id];
  return v ? UC + 'banner_timelines/' + v : null;
}
var CLK =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
var TKT =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" opacity=".9"/></svg>';
function nm(c) {
  return String(c.n || '').replace(/^\[[^\]]*\]\s*/, '');
}
function lpUma(c) {
  var L = ucUma(c.id),
    cls = rarOf(c.id) || 'u',
    own = c.own == 'Có';
  var inner = L
    ? '<img class="bs" loading="lazy" alt="" src="' +
      L[0] +
      '" onerror="lpErr(this)"><img class="fg" loading="lazy" alt="" src="' +
      L[1] +
      '" onerror="this.remove()">'
    : cardImg(c.id);
  return (
    '<div class="lp ' +
    cls +
    (L ? '' : ' nolay') +
    '" data-id="' +
    c.id +
    '" title="' +
    esc(c.n || '') +
    '"><div class="lbx">' +
    inner +
    (own ? '<span class="own">' + X('Owned', 'Đã có') + '</span>' : '') +
    '</div><span class="n">' +
    esc(nm(c)) +
    '</span></div>'
  );
}
function saSup(c) {
  var u = ucSup(c.id),
    sp = cardTy(c.id),
    cls = rarOf(c.id) || 'ssr',
    own = c.own == 'Có';
  var inner = u ? '<img loading="lazy" alt="" src="' + u + '" onerror="saErr(this)">' : cardImg(c.id, '', '', true);
  return (
    '<div class="sa ' +
    cls +
    (u ? '' : ' noart') +
    '" data-id="' +
    c.id +
    '" title="' +
    esc(c.n || '') +
    '"><div class="sbx">' +
    inner +
    (sp ? tyIco(sp.type, 'tyb') : '') +
    (own
      ? sp && sp.lb != null
        ? '<span class="own lb"><span class="lbd">' + lbInner(sp.lb) + '</span></span>'
        : '<span class="own">' + X('Owned', 'Đã có') + '</span>'
      : '') +
    '</div><span class="n">' +
    esc(nm(c)) +
    '</span></div>'
  );
}
function bnPanel(b) {
  var cs = b.c.filter(function (c) {
      return c.id;
    }),
    main = cs.filter(function (c) {
      return c.tgt;
    });
  if (!main.length) main = cs.slice(0, 3);
  var rest = cs.filter(function (c) {
    return main.indexOf(c) < 0;
  });
  var U = b.t == 'U',
    pi = [];
  if (b.pull && b.lp > 0) {
    pi.push('<b>' + N(b.lp) + '</b>' + X(' pulls planned', ' lượt dự kiến'));
    if (b.lt != null) pi.push(N(b.lt * 150) + X(' carats', ' carat'));
    if (b.sure != null) pi.push(b.sure + X(' guaranteed', ' bản chắc chắn'));
    if (b.mlb != null) pi.push(X('MLB ', 'MLB ') + odds(b.mlb));
    else if (b.p1 != null) pi.push(X('Extra copy ', 'Thêm bản ') + odds(b.p1));
  }
  var chips =
    (b.free > 0
      ? '<span class="ck fp" title="' + X('Free pulls', 'Lượt miễn phí') + '">' + TKT + N(b.free) + '</span>'
      : '') +
    (b.e >= TODAY ? nhCardBtn(b) : b.pull ? '<span class="ck pl">PULL</span>' : '') +
    (b.nr ? '<span class="ck">' + esc(V(b.nr)) + '</span>' : '') +
    (b.src == 'Dự kiến' ? conf('e') : '');
  return (
    '<div class="bp ' +
    (U ? 'pu' : 'ps') +
    (b.pull ? ' pull' : '') +
    '"><div class="bph"><span class="lab">' +
    (U ? X('Umamusume', 'Umamusume') : X('Support Cards', 'Support Cards')) +
    '</span><span class="cks">' +
    chips +
    '</span></div>' +
    '<div class="' +
    (U ? 'lps' : 'sas') +
    '">' +
    main
      .slice(0, 4)
      .map(U ? lpUma : saSup)
      .join('') +
    '</div>' +
    (rest.length
      ? '<div class="also"><span class="lab">' +
        X('Other rate-ups', 'Rate-up khác') +
        '</span>' +
        rest
          .map(function (c) {
            return '<span class="ch">' + cardImg(c.id) + esc(nm(c)) + '</span>';
          })
          .join('') +
        '</div>'
      : '') +
    (pi.length ? '<div class="pi">' + pi.join('<i>·</i>') + '</div>' : '') +
    '</div>'
  );
}
function bnCard(d, g) {
  var all = g.U.concat(g.S),
    b0 = all[0],
    e = Math.max.apply(
      null,
      all.map(function (b) {
        return b.e;
      }),
    );
  var names = [];
  all.forEach(function (b) {
    var cs = b.c.filter(function (c) {
        return c.id;
      }),
      mn = cs.filter(function (c) {
        return c.tgt;
      });
    if (!mn.length) mn = cs.slice(0, b.t == 'U' ? 2 : 2);
    mn.forEach(function (c) {
      var n = nm(c);
      if (n && names.indexOf(n) < 0) names.push(n);
    });
  });
  if (!names.length && b0.name) names = [b0.name];
  var title =
    names.slice(0, 2).map(esc).join('<i class="dt">·</i>') +
    (names.length > 2 ? '<span class="more2">+' + (names.length - 2) + '</span>' : '');
  var gb = all.filter(function (b) {
      return b.g;
    })[0],
    gl = b0.src != 'Dự kiến', /* banner chưa công bố ở Global: ảnh umacarat/GameTora là bản Nhật/Hàn → dùng chân dung */
    au = gl ? ucArt(b0.id) : null;
  var src = au || (gl && gb ? GT + 'en/gacha/img_bnr_gacha_' + gb.g + '.png' : null);
  var art = src
    ? '<div class="bart" data-fb="' +
      b0.k +
      '" data-g="' +
      (gb ? gb.g : '') +
      '"><img loading="lazy" alt="" src="' +
      src +
      '" onerror="artErr(this)"></div>'
    : gl
      ? '<div class="bart noart">' + thumbs(b0) + '</div>'
      : ''; /* banner chưa công bố ở Global: bỏ hàng ảnh, chân dung ở dưới đã đủ */
  var soon = d > TODAY,
    n = soon ? d - TODAY : e - TODAY,
    pull = all.some(function (b) {
      return b.pull;
    });
  var fav = all.some(function (b) {
    return b.c.some(function (c) {
      return String(c.n || '').indexOf(FAV) >= 0;
    });
  });
  var pb = all.filter(function (b) {
      return b.pull && (b.before != null || b.after != null);
    }),
    strip = '';
  if (pb.length) {
    var bf = Math.max.apply(
        null,
        pb.map(function (b) {
          return b.before == null ? -1e12 : b.before;
        }),
      ),
      af = Math.min.apply(
        null,
        pb.map(function (b) {
          return b.after == null ? 1e12 : b.after;
        }),
      ),
      ct = pb.reduce(function (a, b) {
        return a + (b.cost != null ? b.cost : (b.lt || 0) * 150);
      }, 0),
      pd = pb
        .map(function (b) {
          return b.ntx != null ? b.ntx : b.nt;
        })
        .filter(function (x) {
          return x != null;
        });
    strip =
      '<div class="cstrip"><span class="k">' +
      X('My carats', 'Carat của mình') +
      (pd.length ? ' · ' + X('pay on ', 'trừ ngày ') + fd(Math.min.apply(null, pd)) : '') +
      '</span><span class="v"><b>' +
      (bf > -1e12 ? N(bf) : '?') +
      '</b><span class="ar">→</span><b>' +
      (af < 1e12 ? N(af) : '?') +
      '</b></span><span class="sp">−' +
      N(ct) +
      (pb.some(function (b) {
        return b.cost == null;
      })
        ? conf(
            'q',
            X(
              'Pull cost not in the Banner sheet; counted as pulls × 150',
              'Sheet Banner chưa có chi phí; tạm tính số lượt × 150',
            ),
          )
        : '') +
      '</span>' +
      gradeB(af < 1e12 ? af : null) +
      '</div>';
  } else {
    var pp = all.filter(function (b) {
      return b.pull && b.nt != null && b.nt < TODAY;
    });
    if (pp.length)
      strip =
        '<div class="cstrip done"><span class="k">' +
        X('Paid on ', 'Đã trừ ngày ') +
        fd(pp[0].nt) +
        '</span><span class="v"><b>−' +
        N(
          pp.reduce(function (a, b) {
            return a + (b.lt || 0) * 150;
          }, 0),
        ) +
        '</b><small>' +
        X(' carats', ' carat') +
        '</small></span><span class="sp ok">' +
        X('Done ✓', 'Xong ✓') +
        '</span></div>';
  }
  var cd =
    '<span class="pill' +
    (soon ? ' soon' : '') +
    '">' +
    CLK +
    (soon
      ? X('Opens in ' + n + (n == 1 ? ' day' : ' days'), n + ' ngày nữa mở')
      : X(n + (n == 1 ? ' day' : ' days') + ' left', 'Còn ' + n + ' ngày')) +
    '</span>';
  return (
    '<article class="bnx' +
    (pull ? ' pull' : '') +
    '"><div class="bnh"><div><h3>' +
    title +
    '</h3><div class="ed">' +
    fdy(d) +
    ' – ' +
    fdy(e) +
    ' <span class="tz">(' +
    X('Vietnam Time', 'giờ VN') +
    ')</span> ' +
    srcConf(
      all.some(function (b) {
        return b.src == 'Dự kiến';
      })
        ? 'Dự kiến'
        : all.some(function (b) {
              return b.src == 'Chính thức';
            })
          ? 'Chính thức'
          : null,
    ) +
    '</div></div><div class="pills">' +
    (pull ? '<span class="pill pl">' + X('Planned pull', 'Có pull') + '</span>' : '') +
    cd +
    '</div></div>' +
    strip +
    '<div class="bbody' + (art ? '' : ' na') + '">' +
    art +
    g.U.map(bnPanel).join('') +
    g.S.map(bnPanel).join('') +
    '</div></article>'
  );
}
function renderBanners() {
  var L = M.B.filter(function (b) {
    return b.e >= TODAY && (bnF != 'pull' || b.pull) && (bnF != 'free' || b.free > 0);
  });
  var byS = {},
    days = [];
  L.forEach(function (b) {
    if (!byS[b.s]) {
      byS[b.s] = { U: [], S: [] };
      days.push(b.s);
    }
    byS[b.s][b.t].push(b);
  });
  days.sort(function (a, b) {
    return a - b;
  });
  var lim = bnMore ? days.length : Math.min(days.length, 10),
    h = '',
    lastM = '',
    lastD = null;
  days.slice(0, lim).forEach(function (d, di) {
    var g = byS[d],
      all = g.U.concat(g.S),
      m = monthLabel(d);
    if (m != lastM) {
      h += '<div class="mchip"><span>' + m + '</span></div>';
      lastM = m;
      lastD = null;
    }
    var dot = all[0].dot,
      kb = all[0].kb;
    if (dot && dot != lastD) {
      var im = DOT_IMG[dot],
        pt = /part\s*(\d+)/i.exec(dot);
      h +=
        '<div class="campb"><div class="ct"><div class="cn"><b>' +
        esc(dot.replace(/[,\s]*part\s*\d+/i, '')) +
        '</b>' +
        (pt ? '<span class="pt">Part ' + pt[1] + '</span>' : '') +
        '</div>' +
        (kb ? '<small>' + X('Scenario: ', 'Kịch bản: ') + esc(kb) + '</small>' : '') +
        '</div>' +
        (im ? '<img class="cimg" loading="lazy" alt="" src="' + UC + im + '" onerror="this.remove()">' : '') +
        '</div>';
    }
    lastD = dot || null;
    h += bnCard(d, g);
    var d1 = days[di + 1] != null ? days[di + 1] : d + 14;
    h += evRows(di == 0 ? Math.min(d, TODAY) : d, d1);
  });
  if (!days.length)
    h = '<p class="mut">' + X('Nothing matches this filter.', 'Không có banner nào khớp bộ lọc.') + '</p>';
  if (days.length > 10)
    h +=
      '<button class="more" data-more="1">' +
      (bnMore
        ? X('Show less ▴', 'Thu gọn ▴')
        : X('Show ' + (days.length - lim) + ' more dates ▾', 'Xem thêm ' + (days.length - lim) + ' ngày ▾')) +
      '</button>';
  $('bcols').innerHTML = h;
  reveal();
  $('bnCount').textContent = X('Showing ' + lim + ' of ' + days.length, 'Đang xem ' + lim + '/' + days.length + ' đợt');
}
/* Trang CM: CM kế tiếp (lịch 5 mốc), Hall of Fame với danh hiệu như trong game. */
'use strict';

function renderCM() {
  var nc = M.nextCM,
    sc = cmSched(nc);
  if (sc) {
    var LB = [
      X('Registration opens', 'Mở đăng ký'),
      'Round 1',
      'Round 2',
      X('Finals registration closes', 'Đóng đăng ký Finals'),
      'Finals',
    ];
    sc.forEach(function (x, i) {
      x[0] = LB[i];
    });
  }
  if (!sc) {
    $('cm').innerHTML = '<p class="mut">' + X('No upcoming Champions Meeting.', 'Chưa có CM sắp tới.') + '</p>';
    return;
  }
  var now = nowVN(),
    nx = -1;
  sc.forEach(function (x, i) {
    if (nx < 0 && x[1] > now) nx = i;
  });
  var dn = nx < 0 ? 4 : nx - 1,
    fill = dn < 0 ? 0 : (dn / 4) * 80;
  var dir =
    nc['Hướng'] == 'Right'
      ? X('Right-handed', 'Chiều phải')
      : nc['Hướng'] == 'Left'
        ? X('Left-handed', 'Chiều trái')
        : nc['Hướng'];
  var F = [
    [X('Racecourse', 'Trường đua'), nc['Trường đua']],
    [X('Surface', 'Mặt sân'), nc['Mặt sân']],
    [X('Distance', 'Cự ly'), [nc['Cự ly'], nc['Mét'] ? N(nc['Mét']) + 'm' : ''].filter(Boolean).join(' · ')],
    [X('Direction', 'Hướng chạy'), dir],
    [X('Season', 'Mùa'), nc['Mùa']],
    [X('Weather', 'Thời tiết'), nc['Thời tiết']],
    [X('Ground', 'Mặt đất'), nc['Mặt đất']],
    [X('Your rank target', 'Hạng mục tiêu'), D.ranks.CM],
  ].filter(function (f) {
    return f[1] != null && f[1] !== '';
  });
  $('cm').innerHTML =
    '<div class="cmtop"><div class="cmcov"><img alt="" src="' +
    UC +
    'champions_meetings/cm-' +
    nc['CM'] +
    '.png" onerror="this.remove()"><div class="o"><b>Champions Meeting ' +
    nc['CM'] +
    ' · ' +
    esc(nc['Cup'] || '') +
    '</b><span>' +
    fd(num(nc['Bắt đầu (Global)'])) +
    ' – ' +
    fdy(num(nc['Kết thúc (Global)'])) +
    '</span></div></div>' +
    '<div class="cmf">' +
    F.map(function (f) {
      return '<div><small>' + f[0] + '</small><b>' + esc(V(f[1])) + '</b></div>';
    }).join('') +
    '</div></div>' +
    '<div class="stp"><i class="bar" style="width:' +
    fill +
    '%"></i>' +
    sc
      .map(function (x, i) {
        var d = x[1] <= now;
        return (
          '<div class="s' +
          (d ? ' done' : '') +
          (i == nx ? ' nx' : '') +
          '"><span class="dt">' +
          (d ? '✓' : i + 1) +
          '</span><span class="k">' +
          x[0] +
          '</span><b>' +
          (LANG == 'vi' ? dmhm(x[1]) : fd(Math.floor(x[1] + 1e-9)) + ', ' + hm(x[1]).replace(/^0/, '')) +
          '</b><span class="c">' +
          (d ? X('Done', 'Đã qua') : cmLeft(x[1])) +
          '</span></div>'
        );
      })
      .join('') +
    '</div>' +
    '<p class="mut" style="margin:10px 0 0">' +
    conf('e', X('Round times are estimated from the CM23 pattern', 'Giờ các vòng ước tính theo mẫu CM23')) +
    ' ' +
    X(
      'Round times follow the CM23 pattern. Ranks used in the forecast',
      'Giờ các vòng theo mẫu CM23. Hạng dùng cho dự báo',
    ) +
    ': CM ' +
    esc(D.ranks.CM || '—') +
    ' · LoH ' +
    esc(D.ranks.LoH || '—') +
    '</p>';
}
var TIER_NM = {
  plat: ['Platinum', 'Bạch kim'],
  gold: ['Gold', 'Vàng'],
  silver: ['Silver', 'Bạc'],
  bronze: ['Bronze', 'Đồng'],
};
function cupKey(c) {
  var m = String(c || '').match(/^(\w+)/);
  return m ? m[1] : '';
}
/* Tier rules = the game's finals rewards: Graded A 1st/2nd/3rd = Platinum/Gold/Silver, Graded B = Gold/Silver/Bronze, Open = Silver/Bronze */
function cmTitleTier(c) {
  if (!c.r) return 'up';
  var r = +c.r;
  if (c.g == 'A') return ['plat', 'gold', 'silver'][r - 1] || 'part';
  if (c.g == 'B') return ['gold', 'silver', 'bronze'][r - 1] || 'part';
  if (c.g == 'Open') return r == 1 ? 'silver' : r <= 3 ? 'bronze' : 'part';
  return 'part';
}
function titlePlate(c, star) {
  var t = cmTitleTier(c),
    k = cupKey(c.cup),
    md = CM_MED[k],
    nm = TIER_NM[t];
  var txt = esc(k ? k + ' Cup' : c.cup) + (nm ? ' ' + X(nm[0], nm[1]) : '') + (star ? ' ★' : '');
  return (
    '<span class="ttl t-' +
    t +
    '">' +
    (md ? '<img class="md" alt="" src="' + md + '">' : '<span class="md"></span>') +
    '<span class="tx">' +
    txt +
    '</span></span>'
  );
}
function tierChip(t, n, lb) {
  return (
    '<span class="tc"><span class="ttl t-' +
    t +
    ' chip"><span class="tx">' +
    lb +
    '</span></span><b>' +
    n +
    '</b></span>'
  );
}
var hofSel = null;
function hofCard(c, star) {
  var rk = !c.r
    ? ['', X('Upcoming', 'Sắp diễn ra')]
    : c.g == 'A'
      ? c.r == 1
        ? ['g1', X('Champion', 'Vô địch')]
        : c.r == 2
          ? ['g2', X('2nd · A Finals', 'Hạng 2 · A Finals')]
          : c.r == 3
            ? ['g3', X('3rd · A Finals', 'Hạng 3 · A Finals')]
            : ['', 'A Finals']
      : c.g == 'Open'
        ? ['', 'Open League ' + (c.r || '')]
        : c.g
          ? [
              '',
              X(
                'Group ' + c.g + ' · ' + c.r + (c.r == 1 ? 'st' : c.r == 2 ? 'nd' : c.r == 3 ? 'rd' : 'th'),
                'Nhóm ' + c.g + ' · hạng ' + c.r,
              ),
            ]
          : ['', '—'];
  var me = c.o1 == 'Me' ? c.w1 : c.w2,
    op = c.o1 == 'Me' ? null : c.w1;
  return (
    '<article class="hc' +
    (rk[0] == 'g1' ? ' win' : '') +
    '"><div class="cv"><img loading="lazy" alt="" src="' +
    UC +
    'champions_meetings/cm-' +
    c.id +
    '.png" onerror="this.remove()"><span class="rk ' +
    rk[0] +
    '">' +
    rk[1] +
    '</span><span class="no">CM ' +
    c.id +
    '</span></div><div class="bd">' +
    (c.r ? '<div class="tpl">' + titlePlate(c, star) + '</div>' : '') +
    '<div class="tt">' +
    esc(c.cup) +
    '</div><div class="co">' +
    esc([c.tr, c.surf, c.dist].filter(Boolean).join(' · ')) +
    (c.s ? ' · ' + fdy(c.s) : '') +
    '</div>' +
    (me
      ? '<div class="um">' +
        umaImg(me) +
        '<div><small>' +
        X('Your Uma', 'Uma của bạn') +
        '</small>' +
        esc(me) +
        '</div></div>'
      : '') +
    (op
      ? '<div class="um">' +
        umaImg(op) +
        '<div><small>' +
        X('Winner', 'Về nhất') +
        '</small>' +
        esc(op) +
        '</div></div>'
      : '') +
    (c.m ? '<div class="nt">' + esc(c.m) + '</div>' : '') +
    '</div></article>'
  );
}
function renderHof() {
  var C = M.CMS.filter(function (c) {
    return c.r || c.m || (num(c.e) != null && c.e >= TODAY);
  });
  if (!C.length) {
    $('hof').innerHTML =
      '<p class="mut">' +
      X('No CM results yet. Log them in the PvP log (Nhật ký PvP).', 'Chưa có kết quả CM nào trong Nhật ký PvP.') +
      '</p>';
    $('hofSum').textContent = '';
    return;
  }
  var done = C.filter(function (c) {
      return c.r;
    }),
    cnt = { plat: 0, gold: 0, silver: 0, bronze: 0 },
    seen = {},
    star = {};
  done
    .slice()
    .sort(function (a, b) {
      return a.id - b.id;
    })
    .forEach(function (c) {
      var t = cmTitleTier(c);
      if (cnt[t] == null) return;
      cnt[t]++;
      var key = cupKey(c.cup) + '|' + t;
      seen[key] = (seen[key] || 0) + 1;
      if (seen[key] > 1) star[c.id] = 1;
    });
  $('hofSum').textContent = X(
    done.length +
      ' seasons · ' +
      done.filter(function (c) {
        return c.g == 'A';
      }).length +
      ' A Finals',
    done.length +
      ' mùa · ' +
      done.filter(function (c) {
        return c.g == 'A';
      }).length +
      ' lần A Finals',
  );
  var yrs = {},
    order = [];
  C.forEach(function (c) {
    var y = c.s ? dd(c.s).getUTCFullYear() : '—';
    if (!yrs[y]) {
      yrs[y] = [];
      order.push(y);
    }
    yrs[y].push(c);
  });
  order.reverse();
  if (
    hofSel == null ||
    !C.some(function (c) {
      return c.id == hofSel;
    })
  )
    hofSel = (done[done.length - 1] || C[0]).id;
  var head =
    '<div class="cabhd">' +
    ['plat', 'gold', 'silver', 'bronze']
      .map(function (t) {
        return tierChip(t, cnt[t], X(TIER_NM[t][0], TIER_NM[t][1]));
      })
      .join('') +
    '<span class="hint">' +
    X(
      "Titles follow the game's finals rewards. Click one for the race details.",
      'Danh hiệu theo đúng phần thưởng chung kết trong game. Bấm vào để xem chi tiết cuộc đua.',
    ) +
    '</span></div>';
  var sel = C.filter(function (c) {
    return c.id == hofSel;
  })[0];
  $('hof').innerHTML =
    '<div class="cab">' +
    head +
    order
      .map(function (y) {
        return (
          '<div class="shelf"><div class="yr">' +
          y +
          '</div><div class="row">' +
          yrs[y]
            .slice()
            .reverse()
            .map(function (c) {
              var lb = !c.r
                ? X('Upcoming', 'Sắp diễn ra')
                : (c.g == 'A'
                    ? 'A Finals'
                    : c.g == 'Open'
                      ? 'Open League'
                      : c.g
                        ? X('Group ' + c.g, 'Nhóm ' + c.g)
                        : '') +
                  ' · ' +
                  ordn(c.r);
              return (
                '<button class="tro' +
                (hofSel == c.id ? ' sel' : '') +
                '" data-id="' +
                c.id +
                '">' +
                titlePlate(c, star[c.id]) +
                '<span class="cap"><b>CM ' +
                c.id +
                '</b> · ' +
                lb +
                (RACES[c.id] ? '<i class="rpdot" title="' + X('Replay available', 'Có replay') + '">▶</i>' : '') +
                '</span></button>'
              );
            })
            .join('') +
          '</div></div>'
        );
      })
      .join('') +
    '</div><div class="cabdet' +
    (sel && RACES[sel.id] ? ' wide' : '') +
    '">' +
    hofCard(sel, star[sel.id]) +
    (sel ? rpMoment(sel) : '') +
    '</div>';
  rpBar();
  rpInit();
  rpChartInit();
  renderCmAn();
}
/* Trang Plan: biểu đồ số dư, kịch bản pull, thu chi theo tháng/tuần, kế hoạch pull, kiểm tra dữ liệu. */
'use strict';

/* ===== Pull scenarios: switch planned pulls off / add unplanned banners, see the balance change (never writes to Excel) ===== */
var SCN = { off: {}, add: {} },
  SCN_ALL = false;
function scnKey(b) {
  return b.s + '|' + b.t + '|' + bnName(b);
}
function scnEst(b) {
  return Math.max(0, 200 - (b.free || 0)) * 150;
}
function scnOn() {
  return Object.keys(SCN.off).length + Object.keys(SCN.add).length > 0;
}
function scnDelta(d) {
  var x = 0;
  M.pulls.forEach(function (p) {
    if (!SCN.off[scnKey(p)]) return;
    var ev = M.pev.filter(function (e) {
        return e.p === p;
      }),
      tw = ev.reduce(function (a, e) {
        return a + Math.max(0, e.w);
      }, 0);
    ev.forEach(function (e) {
      if (e.d <= d) x += (p.cost || 0) * (tw ? Math.max(0, e.w) / tw : 1 / ev.length);
    });
  });
  M.B.forEach(function (b) {
    if (SCN.add[scnKey(b)] && Math.max(b.s, TODAY) <= d) x -= scnEst(b);
  });
  return x;
}
function renderScn() {
  var el = $('scn');
  if (!el) return;
  var P = M.pulls.filter(function (p) {
      return p.ntx <= TODAY + 183;
    }),
    U = M.B.filter(function (b) {
      return !b.pull && b.e >= TODAY && b.s <= TODAY + 183;
    });
  var R = M.S.filter(function (r) {
    return r.d >= TODAY && r.d <= TODAY + 183 && r.bal != null;
  });
  if (R.length < 2) {
    el.innerHTML = '';
    return;
  }
  var lowP = Math.min.apply(
      null,
      R.map(function (r) {
        return r.bal;
      }),
    ),
    endP = R[R.length - 1].bal,
    sc = R.map(function (r) {
      return r.bal + scnDelta(r.d);
    }),
    lowS = Math.min.apply(null, sc),
    endS = sc[sc.length - 1];
  var chip = function (b, on, kind, extra) {
    return (
      '<button class="scc' +
      (on ? ' on' : '') +
      ' ' +
      kind +
      '" data-k="' +
      esc(scnKey(b)) +
      '" data-kind="' +
      kind +
      '"><span class="scb"></span><span class="nm">' +
      esc(bnName(b)) +
      '</span><small>' +
      extra +
      '</small></button>'
    );
  };
  var cmp = function (lb, a, b) {
    var dlt = b - a;
    return (
      '<div><small>' +
      lb +
      '</small><b>' +
      N(Math.round(b)) +
      ' ' +
      gradeB(b) +
      '</b>' +
      (scnOn()
        ? '<em class="' +
          (dlt >= 0 ? 'up' : 'dn') +
          '">' +
          (dlt >= 0 ? '+' : '−') +
          N(Math.abs(Math.round(dlt))) +
          X(' vs plan', ' so với kế hoạch') +
          '</em>'
        : '<em>' + X('Current plan', 'Kế hoạch hiện tại') + '</em>') +
      '</div>'
    );
  };
  el.innerHTML =
    '<div class="scs">' +
    cmp(X('Lowest balance, next 6 months', 'Số dư thấp nhất, 6 tháng tới'), lowP, lowS) +
    cmp(X('Balance in 6 months', 'Số dư sau 6 tháng'), endP, endS) +
    '</div>' +
    '<div class="sck">' +
    X('Planned pulls (click to skip one)', 'Banner đã định pull (bấm để thử bỏ)') +
    '</div><div class="scl">' +
    (P.length
      ? P.map(function (p) {
          return chip(p, !SCN.off[scnKey(p)], 'pl', fd(p.ntx) + ' · −' + N(Math.round(p.cost || 0)));
        }).join('')
      : '<span class="mut">—</span>') +
    '</div>' +
    '<div class="sck">' +
    X('Other banners (click to try pulling)', 'Banner khác (bấm để thử pull)') +
    ' <span class="mut">' +
    X('· ≈ (200 − free pulls) × 150 carats, tickets not counted', '· ≈ (200 − lượt free) × 150 carat, chưa tính vé') +
    '</span></div><div class="scl">' +
    U.filter(function (b) {
      return SCN_ALL || b.s <= TODAY + 45 || SCN.add[scnKey(b)];
    })
      .map(function (b) {
        return chip(b, !!SCN.add[scnKey(b)], 'ad', fd(Math.max(b.s, TODAY)) + ' · ≈ −' + N(scnEst(b)));
      })
      .join('') +
    (U.length >
    U.filter(function (b) {
      return b.s <= TODAY + 45;
    }).length
      ? '<button class="scmore">' +
        (SCN_ALL
          ? X('Show only the next 45 days', 'Chỉ hiện 45 ngày tới')
          : X(
              'Show all ' + U.length + ' banners in the next 6 months',
              'Hiện cả ' + U.length + ' banner trong 6 tháng tới',
            )) +
        '</button>'
      : '') +
    '</div>' +
    (scnOn()
      ? '<button class="screset">' + X('Back to the current plan', 'Về lại kế hoạch hiện tại') + '</button>'
      : '') +
    '<p class="mut scn-n">' +
    X(
      'This is only a what-if. Nothing is written to Excel; mark Pull with the Log button or in the Kế hoạch pull sheet to make it real.',
      'Đây chỉ là thử nghiệm, không ghi gì vào Excel. Muốn áp dụng thật, đánh Pull bằng nút Log hoặc ở sheet Kế hoạch pull.',
    ) +
    '</p>';
}
function balChart() {
  var R = M.S.filter(function (r) {
    return r.d >= TODAY && r.d <= TODAY + 183 && r.bal != null;
  });
  var box = $('balChart');
  if (R.length < 2) {
    box.innerHTML =
      '<div class="s">' + X('Not enough ledger rows to draw the chart.', 'Sổ carat chưa đủ dòng để vẽ.') + '</div>';
    return;
  }
  var W = Math.max(320, Math.round(box.clientWidth || 1000)),
    H = W < 600 ? 200 : 230,
    L = 44,
    Rr = 12,
    Tp = 14,
    Bt = 26,
    x0 = R[0].d,
    x1 = R[R.length - 1].d;
  var SC = scnOn()
      ? R.map(function (r) {
          return r.bal + scnDelta(r.d);
        })
      : null,
    allV = R.map(function (r) {
      return r.bal;
    }).concat(SC || []);
  var lo = Math.min(0, Math.min.apply(null, allV)),
    hi = Math.max.apply(null, allV);
  var step =
    [5000, 10000, 20000, 25000, 50000, 100000].filter(function (s) {
      return (hi - lo) / s <= 5;
    })[0] || 200000;
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  if (hi == lo) hi = lo + step;
  var X_ = function (d) {
      return L + ((d - x0) / (x1 - x0 || 1)) * (W - L - Rr);
    },
    Y_ = function (v) {
      return Tp + ((hi - v) / (hi - lo)) * (H - Tp - Bt);
    };
  var g = '';
  for (var v = lo; v <= hi + 1; v += step)
    g +=
      '<line x1="' +
      L +
      '" x2="' +
      (W - Rr) +
      '" y1="' +
      Y_(v) +
      '" y2="' +
      Y_(v) +
      '" stroke="' +
      (v == 0 ? '#6f7886' : '#272c36') +
      '" stroke-width="1"' +
      (v == 0 && lo < 0 ? ' stroke-dasharray="4 4"' : '') +
      '/><text x="' +
      (L - 8) +
      '" y="' +
      (Y_(v) + 4) +
      '" text-anchor="end">' +
      (Math.abs(v) >= 1000 ? v / 1000 + 'k' : v) +
      '</text>';
  R.forEach(function (r) {
    var d = dd(r.d);
    if (d.getUTCDate() == 1)
      g +=
        '<line x1="' +
        X_(r.d) +
        '" x2="' +
        X_(r.d) +
        '" y1="' +
        (H - Bt) +
        '" y2="' +
        (H - Bt + 4) +
        '" stroke="#6f7886"/><text x="' +
        X_(r.d) +
        '" y="' +
        (H - 8) +
        '" text-anchor="middle">' +
        (LANG == 'vi' ? 'Th' + (d.getUTCMonth() + 1) : MONS[d.getUTCMonth()]) +
        '</text>';
  });
  var pts = R.map(function (r) {
    return X_(r.d).toFixed(1) + ',' + Y_(r.bal).toFixed(1);
  });
  var area =
    'M' + X_(x0) + ',' + Y_(Math.max(lo, 0)) + 'L' + pts.join('L') + 'L' + X_(x1) + ',' + Y_(Math.max(lo, 0)) + 'Z';
  var byD = {};
  M.pev.forEach(function (e) {
    if (e.d <= x1) (byD[e.d] = byD[e.d] || []).push(e.p);
  });
  var dots = Object.keys(byD)
    .map(function (d) {
      var r = R.filter(function (x) {
        return x.d == d;
      })[0];
      return r
        ? '<circle cx="' + X_(r.d) + '" cy="' + Y_(r.bal) + '" r="5" fill="#ffc83d" stroke="#171a21" stroke-width="2"/>'
        : '';
    })
    .join('');
  var lw = M.low,
    lab = '';
  if (lw && lw.d <= x1) {
    var lx = X_(lw.d),
      ly = Y_(lw.bal),
      lf = lx > L + 110;
    lab =
      '<text x="' +
      (lf ? lx - 10 : lx + 10) +
      '" y="' +
      (ly + 4) +
      '" text-anchor="' +
      (lf ? 'end' : 'start') +
      '" style="fill:#eef1f5;font-weight:700">' +
      X('Lowest ', 'Thấp nhất ') +
      N(lw.bal) +
      '</text>';
  }
  box.innerHTML =
    '<div class="lg"><span><i style="width:16px;height:2px;background:#ff6aa9"></i>' +
    X('Projected balance', 'Số dư dự báo') +
    '</span><span><i style="width:10px;height:10px;border-radius:50%;background:#ffc83d"></i>' +
    X('Planned pull', 'Ngày pull') +
    '</span>' +
    (SC
      ? '<span><i style="width:16px;height:0;border-top:2px dashed #5fb0e8"></i>' +
        X('Your scenario', 'Kịch bản thử') +
        '</span>'
      : '') +
    '</div>' +
    '<svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" role="img" aria-label="' +
    X('Projected carat balance for the next 6 months', 'Số dư carat dự báo 6 tháng tới') +
    '"><defs><linearGradient id="balG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff6aa9" stop-opacity=".28"/><stop offset="1" stop-color="#ff6aa9" stop-opacity="0"/></linearGradient></defs>' +
    g +
    '<path d="' +
    area +
    '" fill="url(#balG)"/><polyline points="' +
    pts.join(' ') +
    '" fill="none" stroke="#ff6aa9" stroke-width="2" stroke-linejoin="round"/>' +
    (SC
      ? '<polyline points="' +
        R.map(function (r, i) {
          return X_(r.d).toFixed(1) + ',' + Y_(SC[i]).toFixed(1);
        }).join(' ') +
        '" fill="none" stroke="#5fb0e8" stroke-width="2" stroke-dasharray="6 4" stroke-linejoin="round"/>'
      : '') +
    dots +
    lab +
    '<line id="balX" y1="' +
    Tp +
    '" y2="' +
    (H - Bt) +
    '" stroke="#a3abb8" stroke-width="1" visibility="hidden"/><circle id="balP" r="5" fill="#ff6aa9" stroke="#171a21" stroke-width="2" visibility="hidden"/><rect id="balHit" x="' +
    L +
    '" y="0" width="' +
    (W - L - Rr) +
    '" height="' +
    H +
    '" fill="transparent"/></svg><div id="balTip" hidden></div>';
  var svg = box.querySelector('svg'),
    hit = $('balHit'),
    tip = $('balTip');
  function show(ev) {
    var bb = svg.getBoundingClientRect(),
      cx = (((ev.touches ? ev.touches[0].clientX : ev.clientX) - bb.left) / bb.width) * W;
    var d = Math.round(x0 + ((cx - L) / (W - L - Rr)) * (x1 - x0)),
      r = R.filter(function (x) {
        return x.d == d;
      })[0];
    if (!r) return;
    $('balX').setAttribute('x1', X_(r.d));
    $('balX').setAttribute('x2', X_(r.d));
    $('balX').setAttribute('visibility', 'visible');
    $('balP').setAttribute('cx', X_(r.d));
    $('balP').setAttribute('cy', Y_(r.bal));
    $('balP').setAttribute('visibility', 'visible');
    var ps = byD[r.d] || [];
    tip.innerHTML =
      '<div class="m">' +
      fdy(r.d) +
      '</div><b>' +
      N(r.bal) +
      '</b> ' +
      X('carats', 'carat') +
      (SC
        ? '<div class="m" style="color:#8cc8f0">' +
          X('Scenario ', 'Kịch bản ') +
          N(Math.round(r.bal + scnDelta(r.d))) +
          '</div>'
        : '') +
      (r.thu ? '<div class="m">+' + N(r.thu) + X(' income', ' thu') + '</div>' : '') +
      (r.chi ? '<div class="m">−' + N(r.chi) + X(' spent', ' chi') + '</div>' : '') +
      ps
        .map(function (p) {
          return '<div>● ' + esc(bnName(p)) + '</div>';
        })
        .join('');
    tip.hidden = false;
    var px = (X_(r.d) / W) * bb.width,
      tw = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(0, px + 12), bb.width - tw) + 'px';
    tip.style.top = (Y_(r.bal) / H) * bb.height + 22 + 'px';
  }
  function hide() {
    tip.hidden = true;
    $('balX').setAttribute('visibility', 'hidden');
    $('balP').setAttribute('visibility', 'hidden');
  }
  hit.addEventListener('mousemove', show);
  hit.addEventListener('touchstart', show, { passive: true });
  hit.addEventListener('touchmove', show, { passive: true });
  hit.addEventListener('mouseleave', hide);
}
function renderPlan() {
  var P = M.pulls.filter(function (p) {
    return p.ntx <= TODAY + 183;
  });
  if (!P.length) {
    $('plan').innerHTML =
      '<p class="mut">' +
      X('No banner is marked Pull yet (Log button or the Kế hoạch pull sheet).', 'Chưa đánh Pull banner nào (nút Log hoặc sheet Kế hoạch pull).') +
      '</p>';
    return;
  }
  $('plan').innerHTML =
    '<table><thead><tr><th>Banner</th><th>' +
    X('Pull date', 'Ngày trừ') +
    '</th><th class="r">' +
    X('Carats spent', 'Chi') +
    '</th><th class="r">' +
    X('Balance after', 'Còn') +
    '</th></tr></thead><tbody>' +
    P.map(function (p) {
      return (
        '<tr><td>' +
        (p.c
          .filter(function (c) {
            return c.tgt && c.id;
          })
          .slice(0, 2)
          .map(function (c) {
            return fr(c.id, '<img class="av" src="' + cardSrc(c.id) + '" alt="" onerror="imgFb(this)">', 'sm');
          })
          .join('') || '') +
        esc(bnName(p)) +
        '</td><td class="nw">' +
        (p.ev.length > 1 ? fd(p.ev[0]) + ' + ' + fdy(p.ev[1]) : fdy(p.ev[0] || p.nt)) +
        '</td><td class="r">' +
        N(p.cost) +
        '</td><td class="r ' +
        (p.after < 0 ? 'bad' : p.after < 10000 ? 'warn' : 'ok') +
        '">' +
        N(p.after) +
        gradeB(p.after) +
        '</td></tr>'
      );
    }).join('') +
    '</tbody></table>';
}
function renderChecks() {
  var C = M.checks || [],
    bad = C.filter(function (c) {
      return num(c[1]) > 0;
    });
  $('checks').innerHTML = !C.length
    ? '<p class="mut">' + X('Could not read the Kiểm tra sheet.', 'Không đọc được sheet Kiểm tra.') + '</p>'
    : !bad.length
      ? '<p class="ok" style="margin:0">' +
        X('All OK (' + C.length + ' checks).', 'Tất cả OK (' + C.length + ' phép kiểm tra).') +
        '</p>'
      : '<table><tbody>' +
        bad
          .map(function (c) {
            var known = KNOWN_CK(c);
            return (
              '<tr><td class="mut">' + CK_REF(c) + '</td><td>' + esc(V(c[0])) +
              (known ? ' <small class="mut">' + X('(known, ignore)', '(đã biết, bỏ qua)') + '</small>' : '') +
              (c[3] ? '<br><small class="mut">' + esc(V(c[3])) + '</small>' : '') +
              '</td><td class="r' + (known ? '' : ' bad') + '">' + N(num(c[1])) + '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table><p class="mut" style="margin:8px 0 0">' +
        X(
          'Fix these in Excel (sheet Kiểm tra lists every check with its fix).',
          'Sửa trong Excel (sheet Kiểm tra có đủ các mục và cách xử lý).',
        ) +
        '</p>';
  var P = D && D.parity;
  if (P && P.days)
    $('checks').innerHTML +=
      '<p class="mut" style="margin:8px 0 0">' +
      (P.diff
        ? X('Web vs Excel: ' + P.diff + ' of ' + P.days + ' days differ. Normal after new Log entries; press Refresh All in Excel to cross-check.',
            'Web so với Excel: lệch ' + P.diff + '/' + P.days + ' ngày. Bình thường khi có Log mới; bấm Refresh All trong Excel để đối chiếu.')
        : X('Web vs Excel: all ' + P.days + ' days match.', 'Web so với Excel: khớp cả ' + P.days + ' ngày.')) +
      '</p>';
}
/* ===== Companion pass 2: weekly net, forecast vs real ===== */
function renderWeekly() {
  var S = M.S;
  if (!S.length) {
    $('weekly').innerHTML = '';
    return;
  }
  var mon = function (d) {
      var w = (dd(d).getUTCDay() + 6) % 7;
      return d - w;
    },
    cw = mon(TODAY),
    W = {},
    order = [];
  S.forEach(function (r) {
    var k = mon(r.d);
    if (k < cw - 28 || k > cw + 56) return;
    if (!W[k]) {
      W[k] = { k: k, thu: 0, chi: 0, bal: null };
      order.push(k);
    }
    W[k].thu += r.thu;
    W[k].chi += r.chi;
    if (r.bal != null) W[k].bal = r.bal;
  });
  order = order
    .filter(function (k) {
      return W[k].bal != null;
    })
    .sort(function (a, b) {
      return a - b;
    });
  var mx =
    Math.max.apply(
      null,
      order.map(function (k) {
        return Math.max(W[k].thu, W[k].chi);
      }),
    ) || 1;
  $('weekly').innerHTML =
    '<div class="tw"><table class="wk"><thead><tr><th>' +
    X('Week of', 'Tuần từ') +
    '</th><th class="r">' +
    X('Income', 'Thu') +
    '</th><th class="r">' +
    X('Spend', 'Chi') +
    '</th><th class="r">' +
    X('Net', 'Ròng') +
    '</th><th class="r">' +
    X('Balance at week end', 'Số dư cuối tuần') +
    '</th></tr></thead><tbody>' +
    order
      .map(function (k) {
        var w = W[k],
          net = w.thu - w.chi,
          past = k + 6 < TODAY,
          now = k == cw;
        return (
          '<tr class="' +
          (now ? 'now' : past ? 'past' : '') +
          '"><td class="nw">' +
          fd(k) +
          (now ? ' <span class="tag">' + X('This week', 'Tuần này') + '</span>' : '') +
          '</td><td class="r">' +
          N(w.thu) +
          '</td><td class="r">' +
          (w.chi ? '<span class="sp">' + N(w.chi) + '</span>' : '<span class="mut">—</span>') +
          '</td><td class="r ' +
          (net < 0 ? 'bad' : 'ok') +
          '">' +
          (net > 0 ? '+' : net < 0 ? '−' : '') +
          N(Math.abs(net)) +
          '</td><td class="r">' +
          (w.bal != null ? N(w.bal) + gradeB(w.bal) : '?') +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>' +
    '<p class="mut" style="margin:8px 0 0">' +
    X(
      'Weeks start on Monday. Past weeks are dimmed; balances come from the carat ledger.',
      'Tuần bắt đầu thứ Hai. Tuần đã qua in mờ; số dư lấy từ sổ carat.',
    ) +
    '</p>';
}
function renderFvr() {
  var R = (M.NK || [])
    .filter(function (r) {
      return num(r['Carat thật']) != null && num(r['Dự báo']) != null;
    })
    .sort(function (a, b) {
      return num(a['Ngày']) - num(b['Ngày']);
    });
  var cmp = R.filter(function (r) {
    return num(r['Số ngày']) != null && String(r['Bỏ qua?'] || '') != 'Có';
  });
  if (!cmp.length) {
    $('fvr').innerHTML =
      '<p class="mut">' +
      X(
        'Log real carats in the Nhật ký số dư sheet at least twice to compare.',
        'Ghi carat thật ở sheet Nhật ký số dư ít nhất 2 lần để so sánh.',
      ) +
      '</p>';
    return;
  }
  var td = cmp.reduce(function (a, r) {
      return a + (num(r['Số ngày']) || 0);
    }, 0),
    tc = cmp.reduce(function (a, r) {
      return a + (num(r['Chênh lệch']) || 0);
    }, 0),
    p30 = td ? (tc / td) * 30 : 0;
  var sum =
    '<div class="fvs"><div><small>' +
    X('Checks compared', 'Số lần so') +
    '</small><b>' +
    cmp.length +
    '</b></div><div><small>' +
    X('Drift per 30 days', 'Lệch mỗi 30 ngày') +
    '</small><b class="' +
    (p30 < 0 ? 'bad' : 'ok') +
    '">' +
    (p30 >= 0 ? '+' : '−') +
    N(Math.abs(Math.round(p30))) +
    '</b></div><div class="fvt">' +
    (Math.abs(p30) < 300
      ? X('The forecast is on track.', 'Dự báo đang sát với thực tế.')
      : p30 > 0
        ? X(
            'You earn more than forecast. Plans are on the safe side.',
            'Bạn nhận nhiều hơn dự báo. Kế hoạch đang an toàn.',
          )
        : X(
            'You earn less than forecast. Leave extra margin before big pulls.',
            'Bạn nhận ít hơn dự báo. Nên chừa dư trước các lần pull lớn.',
          )) +
    '</div></div>';
  $('fvr').innerHTML =
    sum +
    '<div class="tw"><table><thead><tr><th>' +
    X('Date', 'Ngày') +
    '</th><th class="r">' +
    X('Forecast', 'Dự báo') +
    '</th><th class="r">' +
    X('Real', 'Thật') +
    '</th><th class="r">' +
    X('Difference', 'Chênh') +
    '</th><th class="r">' +
    X('Days', 'Số ngày') +
    '</th></tr></thead><tbody>' +
    R.slice()
      .reverse()
      .slice(0, 8)
      .map(function (r) {
        var c = num(r['Chênh lệch']),
          base = num(r['Số ngày']) == null;
        return (
          '<tr><td class="nw">' +
          fdy(num(r['Ngày'])) +
          '</td><td class="r">' +
          N(num(r['Dự báo'])) +
          '</td><td class="r"><b>' +
          N(num(r['Carat thật'])) +
          '</b></td><td class="r ' +
          (base ? 'mut' : c < 0 ? 'bad' : 'ok') +
          '">' +
          (base ? X('Starting point', 'Mốc đầu') : (c > 0 ? '+' : c < 0 ? '−' : '') + N(Math.abs(c || 0))) +
          '</td><td class="r mut">' +
          (base ? '—' : N(num(r['Số ngày']))) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>';
}
function renderMonthly() {
  var t0 = dd(TODAY),
    m0 = Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth(), 1) / 864e5 + 25569;
  var th = M.TH.filter(function (r) {
      return r['Tháng'] >= m0;
    }).slice(0, 12),
    box = $('mChart');
  if (!th.length) {
    box.innerHTML =
      '<p class="mut">' + X('No monthly data in the Tháng sheet.', 'Sheet Tháng chưa có dữ liệu.') + '</p>';
    return;
  }
  var W = 1000,
    H = 240,
    L = 44,
    R = 10,
    Tp = 14,
    Bm = 26,
    mx = 0;
  th.forEach(function (r) {
    mx = Math.max(mx, num(r['Tổng thu']) || 0, num(r['Chi (carat)']) || 0);
  });
  var step =
    [10000, 20000, 25000, 50000].filter(function (x) {
      return mx / x <= 5;
    })[0] || 100000;
  mx = Math.ceil(mx / step) * step || step;
  var Y = function (v) {
      return Tp + (H - Tp - Bm) * (1 - v / mx);
    },
    bw = (W - L - R) / th.length,
    g = '';
  for (var v = 0; v <= mx; v += step)
    g +=
      '<line x1="' +
      L +
      '" x2="' +
      (W - R) +
      '" y1="' +
      Y(v) +
      '" y2="' +
      Y(v) +
      '" stroke="' +
      (v ? '#272c36' : '#6f7886') +
      '"/><text x="' +
      (L - 8) +
      '" y="' +
      (Y(v) + 4) +
      '" text-anchor="end">' +
      v / 1000 +
      'k</text>';
  th.forEach(function (r, i) {
    var x = L + i * bw,
      w = Math.min(26, bw * 0.32),
      a = num(r['Tổng thu']) || 0,
      c = num(r['Chi (carat)']) || 0,
      d = dd(r['Tháng']),
      cx = x + bw / 2;
    var bar = function (x0, v, col) {
      if (!v) return '';
      var y = Y(v),
        h = H - Bm - y;
      return (
        '<path d="M' +
        x0 +
        ',' +
        (H - Bm) +
        'V' +
        (y + 4) +
        'q0,-4 4,-4h' +
        (w - 8) +
        'q4,0 4,4V' +
        (H - Bm) +
        'Z" fill="' +
        col +
        '"/>'
      );
    };
    g +=
      '<g class="band" data-i="' +
      i +
      '"><rect class="bg" x="' +
      x +
      '" y="' +
      Tp +
      '" width="' +
      bw +
      '" height="' +
      (H - Tp - Bm) +
      '" fill="transparent"/>' +
      bar(cx - w - 1, a, '#4a9fe8') +
      bar(cx + 1, c, '#e8508f') +
      '<text x="' +
      cx +
      '" y="' +
      (H - 8) +
      '" text-anchor="middle">' +
      (LANG == 'vi' ? 'Th' + (d.getUTCMonth() + 1) : MONS[d.getUTCMonth()]) +
      (d.getUTCMonth() == 0 ? ' ' + String(d.getUTCFullYear()).slice(2) : '') +
      '</text></g>';
  });
  box.innerHTML =
    '<div class="lg"><span><i style="width:10px;height:10px;border-radius:2px;background:#4a9fe8"></i>' +
    X('Income', 'Thu') +
    '</span><span><i style="width:10px;height:10px;border-radius:2px;background:#e8508f"></i>' +
    X('Spent on pulls', 'Chi cho pull') +
    '</span></div><div style="position:relative"><svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" role="img" aria-label="' +
    X('Monthly carat income and spend', 'Thu chi carat theo tháng') +
    '">' +
    g +
    '</svg><div id="mTip" class="ctip" hidden></div></div>';
  var tip = $('mTip'),
    svg = box.querySelector('svg');
  [].forEach.call(box.querySelectorAll('.band'), function (el) {
    el.addEventListener('mouseenter', function () {
      var r = th[+el.dataset.i],
        d = dd(r['Tháng']),
        bb = svg.getBoundingClientRect(),
        x = ((L + (+el.dataset.i + 0.5) * bw) / W) * bb.width;
      tip.innerHTML =
        '<div class="m">' +
        (LANG == 'vi'
          ? 'Tháng ' + (d.getUTCMonth() + 1) + '/' + d.getUTCFullYear()
          : MONS[d.getUTCMonth()] + ' ' + d.getUTCFullYear()) +
        '</div>' +
        X('Income', 'Thu') +
        ' <b>+' +
        N(r['Tổng thu']) +
        '</b><br>' +
        X('Spent', 'Chi') +
        ' <b>' +
        (num(r['Chi (carat)']) ? '−' + N(r['Chi (carat)']) : '0') +
        '</b><br>' +
        X('End balance', 'Số dư cuối tháng') +
        ' <b>' +
        N(r['Số dư cuối tháng']) +
        '</b>';
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(0, x - tip.offsetWidth / 2), bb.width - tip.offsetWidth) + 'px';
      tip.style.top = '8px';
    });
    el.addEventListener('mouseleave', function () {
      tip.hidden = true;
    });
  });
}
/* Trang Collection: album Uma/Support, bộ lọc sở hữu, loại thẻ, năng lực. */
'use strict';

var svState = { k: 'U', o: 'all', q: '', t: 'all', ap: {}, th: 'A' };
var APT_G = [
    ['surf', ['Turf', 'Dirt'], ['Surface', 'Mặt sân']],
    ['dist', ['Sprint', 'Mile', 'Medium', 'Long'], ['Distance', 'Cự ly']],
    ['sty', ['Front', 'Pace', 'Late', 'End'], ['Style', 'Chiến thuật']],
  ],
  APT_R = { S: 8, A: 7, B: 6, C: 5, D: 4, E: 3, F: 2, G: 1 };
function aptOk(x) {
  var t = APT_R[svState.th];
  for (var g in svState.ap) {
    var k = svState.ap[g];
    if (k && !(x.apt && APT_R[x.apt[k]] >= t)) return false;
  }
  return true;
}
function aptKeys() {
  return Object.keys(svState.ap)
    .map(function (g) {
      return svState.ap[g];
    })
    .filter(Boolean);
}
function renderColl() {
  spFixTypes();
  var uo = M.U.filter(function (x) {
      return x.own;
    }).length,
    ssr = M.SP.filter(function (x) {
      return x.r == 'SSR';
    }),
    so = ssr.filter(function (x) {
      return x.own;
    }).length,
    mlb = ssr.filter(function (x) {
      return x.lb == 4;
    }).length,
    ex = ssr.filter(function (x) {
      return x.src != 'Gacha';
    }),
    exo = ex.filter(function (x) {
      return x.own;
    }).length;
  $('svStats').innerHTML = [
    [X('Uma owned', 'Uma đã có'), uo, M.U.length],
    [X('SSR supports owned', 'Support SSR đã có'), so, ssr.length],
    [X('Non-gacha SSR', 'SSR ngoài gacha'), exo, ex.length],
    ['SSR MLB', mlb, ssr.length],
    [
      X('Completion', 'Tỉ lệ hoàn thành'),
      Math.round(((uo + so) / Math.max(1, M.U.length + ssr.length)) * 100) + '%',
      '',
    ],
  ]
    .map(function (c) {
      return (
        '<div class="cstat"><div class="k">' +
        c[0] +
        '</div><div class="v num">' +
        c[1] +
        (c[2] !== '' ? '<small> / ' + c[2] + '</small>' : '') +
        '</div></div>'
      );
    })
    .join('');
  $('svCntU').textContent = uo + '/' + M.U.length;
  $('svCntS').textContent =
    M.SP.filter(function (x) {
      return x.own;
    }).length +
    '/' +
    M.SP.length;
  [].forEach.call($('svKind').children, function (b) {
    b.classList.toggle('on', b.dataset.k == svState.k);
  });
  $('svQ').placeholder = X('Search name or ID', 'Tìm tên hoặc ID');
  var S = svState.k == 'S';
  if (S) {
    var tc = {};
    M.SP.forEach(function (x) {
      tc[x.type] = (tc[x.type] || 0) + 1;
    });
    $('svType').innerHTML =
      '<button data-t="all"' +
      (svState.t == 'all' ? ' class="on"' : '') +
      '>' +
      X('All types', 'Tất cả loại') +
      '</button>' +
      STYPES.map(function (y) {
        return (
          '<button data-t="' +
          y[0] +
          '"' +
          (svState.t == y[0] ? ' class="on"' : '') +
          '>' +
          tyIco(y[0], '') +
          T(y[0]) +
          ' <small>' +
          (tc[y[0]] || 0) +
          '</small></button>'
        );
      }).join('');
    $('svType').hidden = false;
  } else $('svType').hidden = true;
  $('svApt').style.display = S ? 'none' : '';
  if (!S)
    $('svApt').innerHTML =
      APT_G.map(function (g) {
        return (
          '<div class="apg"><span class="k">' +
          X(g[2][0], g[2][1]) +
          '</span>' +
          g[1]
            .map(function (k) {
              return (
                '<button data-g="' +
                g[0] +
                '" data-a="' +
                k +
                '"' +
                (svState.ap[g[0]] == k ? ' class="on"' : '') +
                '>' +
                (g[0] == 'sty' ? '<span class="rsd s' + (g[1].indexOf(k) + 1) + '"></span>' : '') +
                k +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        );
      }).join('') +
      '<div class="apg"><span class="k">' +
      X('At least', 'Tối thiểu') +
      '</span>' +
      ['A', 'B']
        .map(function (t) {
          return '<button data-th="' + t + '"' + (svState.th == t ? ' class="on"' : '') + '>' + t + '</button>';
        })
        .join('') +
      (aptKeys().length ? '<button class="apclr" data-clr="1">' + X('Clear', 'Bỏ lọc') + '</button>' : '') +
      '</div>';
  var q = svState.q.toLowerCase(),
    list = (S ? M.SP : M.U)
      .filter(function (x) {
        if (svState.o != 'all' && String(x.own) != svState.o) return false;
        if (S && svState.t != 'all' && x.type != svState.t) return false;
        if (!S && !aptOk(x)) return false;
        return !q || (x.n + ' ' + x.id).toLowerCase().indexOf(q) >= 0;
      })
      .sort(function (a, b) {
        return (b.gl || 0) - (a.gl || 0) || b.id - a.id;
      });
  $('svSum').textContent = list.length + X(list.length == 1 ? ' card' : ' cards', ' thẻ');
  var it = function (x) {
    return (
      '<div class="it' +
      (x.own ? '' : ' no') +
      '" title="' +
      esc(x.n) +
      (x.type ? ' · ' + esc(T(x.type)) : '') +
      '">' +
      (x.own ? '<span class="own">' + X('Owned', 'Có') + '</span>' : '') +
      fr(
        x.id,
        cardImg(x.id) + (S && x.src && x.src != 'Gacha' ? '<span class="srcb">' + esc(T(x.src)) + '</span>' : ''),
      ) +
      (S ? tyIco(x.type, 'tyb') : '') +
      '<div class="nm">' +
      esc(x.c) +
      '</div>' +
      (!S && aptKeys().length && x.apt
        ? '<div class="apl">' +
          aptKeys()
            .map(function (k) {
              return '<span class="g' + x.apt[k] + '">' + k + ' <b>' + x.apt[k] + '</b></span>';
            })
            .join('') +
          '</div>'
        : '') +
      (S
        ? '<div class="ft">' +
          (x.own ? '<span class="lbd" title="LB ' + (x.lb || 0) + '/4">' + lbInner(x.lb) + '</span>' : '') +
          '</div>'
        : '') +
      '</div>'
    );
  };
  if (!list.length) {
    $('svOut').innerHTML =
      '<p class="mut" style="text-align:center">' +
      X('No cards match this filter.', 'Không có thẻ nào khớp bộ lọc.') +
      '</p>';
    return;
  }
  if (S) {
    var grp = STYPES.map(function (y) {
        return [
          y,
          list.filter(function (x) {
            return x.type == y[0];
          }),
        ];
      }),
      oth = list.filter(function (x) {
        return tyIdx(x.type) < 0;
      });
    if (oth.length) grp.push([['?', '#8b8f9a'], oth]);
    $('svOut').innerHTML = grp
      .filter(function (g) {
        return g[1].length;
      })
      .map(function (g) {
        var o = g[1].filter(function (x) {
          return x.own;
        }).length;
        return (
          '<div class="tygrp" style="--tc:' +
          g[0][1] +
          '"><h4>' +
          tyIco(g[0][0], '') +
          '<span>' +
          (g[0][0] == '?' ? X('Unknown type', 'Chưa rõ loại') : T(g[0][0])) +
          '</span><small>' +
          o +
          ' / ' +
          g[1].length +
          '</small><span class="bar"><i style="width:' +
          Math.round((o / g[1].length) * 100) +
          '%"></i></span></h4><div class="alb">' +
          g[1].map(it).join('') +
          '</div></div>'
        );
      })
      .join('');
  } else
    $('svOut').innerHTML =
      '<div class="alb">' +
      list.slice(0, 240).map(it).join('') +
      '</div>' +
      (list.length > 240
        ? '<p class="mut" style="text-align:center">' +
          X('Showing the first 240, filter to see more.', 'Chỉ hiện 240 thẻ đầu, hãy lọc thêm.') +
          '</p>'
        : '');
}
/* Trang Journey: cột mốc (tblCotMoc + tự động), dòng thời gian, bảng, poster tổng kết năm. */
'use strict';

var JC = {
  'Khởi đầu': '#E6D28A',
  Uma: '#ff6aa9',
  Support: '#5ab4ff',
  CM: '#ffc83d',
  LoH: '#b48cff',
  Oishi: '#3fd17a',
  'Đời thực': '#ff7a6b',
  Khác: '#8b93a1',
};
var JT = {
  'Khởi đầu': 'Start',
  Uma: 'Uma',
  Support: 'Support',
  CM: 'CM',
  LoH: 'LoH',
  Oishi: 'Oishi',
  'Đời thực': 'Real life',
  Khác: 'Other',
};
var jState = { v: 'tl', t: 'all' };
function jType(t) {
  return LANG == 'vi' ? t : JT[t] || t;
}
function jItems() {
  var L = [],
    ord = function (r) {
      return r + (r == 1 ? 'st' : r == 2 ? 'nd' : r == 3 ? 'rd' : 'th');
    };
  (D.tblCotMoc || []).forEach(function (r) {
    if (!r['Tiêu đề']) return;
    L.push({
      d: num(r['Ngày']),
      type: r['Loại'] || 'Khác',
      t: String(r['Tiêu đề']),
      s: r['Câu chuyện'] ? String(r['Câu chuyện']) : '',
      id: num(r['ID ảnh']),
      hl: r['Nổi bật'] == 'Có',
      you: 1,
    });
  });
  var C = M.CMS.filter(function (c) {
      return c.r;
    }),
    cd = function (c) {
      return num(c.e) || num(c.s);
    };
  var res = function (c) {
    return c.g == 'A'
      ? c.r == 1
        ? X('A Finals champion', 'Vô địch A Finals')
        : X(ord(c.r) + ' in A Finals', 'Hạng ' + c.r + ' A Finals')
      : c.g == 'Open'
        ? 'Open League ' + c.r
        : X('Group ' + c.g + ' · ' + ord(c.r), 'Nhóm ' + c.g + ' · hạng ' + c.r);
  };
  var cmIt = function (c, t, s, hl) {
    return { d: cd(c), type: 'CM', t: t, s: s, cm: c.id, hl: hl };
  };
  if (C[0])
    L.push(
      cmIt(
        C[0],
        X('First Champions Meeting logged', 'CM đầu tiên được ghi lại'),
        'CM ' + C[0].id + ' · ' + C[0].cup + ' · ' + res(C[0]) + (C[0].m ? '\n“' + C[0].m + '”' : ''),
      ),
    );
  var fa = C.filter(function (c) {
    return c.g == 'A';
  })[0];
  if (fa)
    L.push(
      cmIt(
        fa,
        X('First time in A Finals', 'Lần đầu vào A Finals'),
        'CM ' + fa.id + ' · ' + fa.cup + ' · ' + res(fa),
        1,
      ),
    );
  var gw = C.filter(function (c) {
    return c.r == 1 && c.g != 'A';
  })[0];
  if (gw && gw !== C[0])
    L.push(cmIt(gw, X('First group win', 'Lần đầu thắng nhóm'), 'CM ' + gw.id + ' · ' + gw.cup + ' · ' + res(gw)));
  C.filter(function (c) {
    return c.g == 'A' && c.r == 1;
  }).forEach(function (c, i) {
    L.push(
      cmIt(
        c,
        X(
          i == 0 ? 'First Platinum trophy' : 'Platinum trophy #' + (i + 1),
          i == 0 ? 'Cúp Platinum đầu tiên' : 'Cúp Platinum thứ ' + (i + 1),
        ),
        'CM ' + c.id + ' · ' + c.cup + (c.w1 && c.o1 == 'Me' ? ' · ' + c.w1 : '') + (c.m ? '\n“' + c.m + '”' : ''),
        1,
      ),
    );
  });
  var best = [0, 0, 0],
    cur = 0,
    st = 0;
  C.forEach(function (c, i) {
    if (c.g == 'A') {
      if (!cur) st = i;
      cur++;
      if (cur > best[0]) best = [cur, st, i];
    } else cur = 0;
  });
  if (best[0] >= 3) {
    var e = C[best[2]];
    L.push(
      cmIt(
        e,
        X(
          'A Finals streak: ' + best[0] + ' in a row' + (best[2] == C.length - 1 ? ' (still going)' : ''),
          'Chuỗi A Finals: ' + best[0] + ' kỳ liên tiếp' + (best[2] == C.length - 1 ? ' (vẫn đang tiếp tục)' : ''),
        ),
        'CM ' + C[best[1]].id + ' → CM ' + e.id,
      ),
    );
  }
  var ag = C.filter(function (c) {
    return /Agnes Digital/.test((c.o1 == 'Me' ? c.w1 : c.w2) || '');
  })[0];
  if (ag)
    L.push(
      cmIt(
        ag,
        X('Agnes Digital’s first CM final', 'Agnes Digital đá CM lần đầu'),
        'CM ' + ag.id + ' · ' + ag.cup + ' · ' + res(ag),
      ),
    );
  (D.tblNhatKy || [])
    .filter(function (r) {
      return r['Loại'] == 'LoH' && r['Hạng đạt'] && !/Không tham gia|None/.test(r['Hạng đạt']);
    })
    .slice(0, 1)
    .forEach(function (r) {
      L.push({
        d: num(r['Kết thúc (Global)']),
        type: 'LoH',
        t: X('First League of Heroes result', 'Kết quả LoH đầu tiên'),
        s: String(r['Tên'] || '') + ' · ' + r['Hạng đạt'],
      });
    });
  var seen = {};
  (D.tblChangelog || []).forEach(function (r) {
    var v = String(r['Phiên bản'] || ''),
      mj = v.match(/^v(\d+)\.0$/);
    if (!mj || seen[v]) return;
    seen[v] = 1;
    L.push({ d: num(r['Ngày']), type: 'Oishi', t: 'Oishi ' + v, s: String(r['Nội dung'] || '') });
  });
  /* replay-based moments (only when the replay folder is connected) */
  var RP_ = Object.keys(RACES || {})
    .map(Number)
    .sort(function (a, b) {
      return a - b;
    })
    .map(function (id) {
      var R = RACES[id],
        H = R.horses.slice().sort(function (a, b) {
          return a.fo - b.fo;
        }),
        mine = H.filter(function (h) {
          return h.mine;
        });
      return {
        c: C.filter(function (c) {
          return c.id == id;
        })[0] || { id: id, cup: '' },
        R: R,
        H: H,
        mine: mine,
      };
    })
    .filter(function (r) {
      return r.mine.length;
    });
  RP_.forEach(function (r) {
    var b = r.mine[0],
      gap = b.fo == 0 ? (r.H[1] ? r.H[1].t - b.t : 9) : b.t - r.H[0].t;
    if (gap <= 0.05)
      L.push(
        cmIt(
          r.c,
          b.fo == 0
            ? X('Photo finish win: ' + gap.toFixed(2) + ' s', 'Thắng sát nút ' + gap.toFixed(2) + ' giây')
            : X('Lost the final by ' + gap.toFixed(2) + ' s', 'Thua chung kết chỉ ' + gap.toFixed(2) + ' giây'),
          'CM ' +
            r.c.id +
            ' · ' +
            r.c.cup +
            ' · ' +
            b.name +
            ' ' +
            ord(b.fo + 1) +
            X(' (from the replay)', ' (theo replay)'),
        ),
      );
    r.mine.forEach(function (h) {
      var R = r.R,
        k = 0;
      for (var q = 0; q < R.fr.length; q++)
        if (R.fr[q][1][h.i] >= R.end) {
          k = q;
          break;
        }
      if (!k) return;
      var ds = R.fr[k][1],
        p0 =
          1 +
          ds.filter(function (x) {
            return x > ds[h.i];
          }).length;
      if (p0 >= 6 && h.fo < 3)
        L.push(
          cmIt(
            r.c,
            X('Comeback: ' + ord(p0) + ' to ' + ord(h.fo + 1), 'Lội ngược dòng: hạng ' + p0 + ' lên ' + (h.fo + 1)),
            'CM ' + r.c.id + ' · ' + r.c.cup + ' · ' + h.name + X(' in the final leg', ' ở chặng cuối'),
            h.fo == 0 ? 1 : 0,
          ),
        );
    });
  });
  var wm = RP_.filter(function (r) {
    return r.mine[0].fo == 0 && r.H[1];
  }).sort(function (a, b) {
    return b.H[1].t - b.mine[0].t - (a.H[1].t - a.mine[0].t);
  })[0];
  if (wm)
    L.push(
      cmIt(
        wm.c,
        X(
          'Biggest finals win: +' + (wm.H[1].t - wm.mine[0].t).toFixed(2) + ' s',
          'Thắng chung kết đậm nhất: +' + (wm.H[1].t - wm.mine[0].t).toFixed(2) + ' giây',
        ),
        'CM ' + wm.c.id + ' · ' + wm.c.cup + ' · ' + wm.mine[0].name,
      ),
    );
  var ab = RP_.map(function (r) {
    return {
      r: r,
      h: r.mine.filter(function (h) {
        return /Agnes Digital/.test(h.name);
      })[0],
    };
  })
    .filter(function (x) {
      return x.h;
    })
    .sort(function (a, b) {
      return a.h.fo - b.h.fo || b.r.c.id - a.r.c.id;
    })[0];
  if (ab)
    L.push(
      cmIt(
        ab.r.c,
        X(
          'Agnes Digital’s best final: ' + ord(ab.h.fo + 1),
          'Kết quả chung kết tốt nhất của Agnes Digital: hạng ' + (ab.h.fo + 1),
        ),
        'CM ' + ab.r.c.id + ' · ' + ab.r.c.cup,
      ),
    );
  var nk = (M.NK || []).filter(function (r) {
    return num(r['Carat thật']) != null;
  })[0];
  if (nk)
    L.push({
      d: num(nk['Ngày']),
      type: 'Oishi',
      t: X('Started logging real carats', 'Bắt đầu ghi carat thật'),
      s: N(num(nk['Carat thật'])) + X(' carats on the first check', ' carat ở lần ghi đầu'),
    });
  return L;
}
/* ===== Year in review (poster drawn as SVG so it can be saved as a PNG) ===== */
var RC_Y = null;
function recapData(Y) {
  var y0 = Date.UTC(Y, 0, 1) / 864e5 + 25569,
    y1 = Date.UTC(Y + 1, 0, 1) / 864e5 + 25569,
    upto = Math.min(TODAY, y1 - 1);
  var S = M.S.filter(function (r) {
      return r.d >= y0 && r.d <= upto;
    }),
    inc = S.reduce(function (a, r) {
      return a + (r.thu || 0);
    }, 0),
    spd = S.reduce(function (a, r) {
      return a + (r.chi || 0);
    }, 0);
  var PB = M.B.filter(function (b) {
    return b.pull && b.nt != null && b.nt >= y0 && b.nt <= upto;
  });
  var C = M.CMS.filter(function (c) {
    return c.r && c.s >= y0 && c.s < y1;
  }).sort(function (a, b) {
    return a.id - b.id;
  });
  var tiers = { plat: 0, gold: 0, silver: 0, bronze: 0 };
  C.forEach(function (c) {
    var t = cmTitleTier(c);
    if (tiers[t] != null) tiers[t]++;
  });
  var reps = C.filter(function (c) {
    return RACES[c.id];
  }).map(function (c) {
    var R = RACES[c.id],
      H = R.horses.slice().sort(function (a, b) {
        return a.fo - b.fo;
      }),
      mine = H.filter(function (h) {
        return h.mine;
      });
    return { c: c, R: R, H: H, mine: mine };
  });
  var won = reps
    .filter(function (r) {
      return r.mine.length && r.mine[0].fo == 0;
    })
    .map(function (r) {
      var w = r.mine[0],
        n2 = r.H[1];
      return { c: r.c, h: w, m: n2 ? n2.t - w.t : 0 };
    })
    .sort(function (a, b) {
      return b.m - a.m;
    });
  var use = {};
  reps.forEach(function (r) {
    r.mine.forEach(function (h) {
      use[h.name] = (use[h.name] || 0) + 1;
    });
  });
  var top = Object.keys(use).sort(function (a, b) {
    return use[b] - use[a];
  })[0];
  var ms = (typeof jItems == 'function' ? jItems() : []).filter(function (x) {
    return x.d != null && x.d >= y0 && x.d < y1;
  }).length;
  var pod = reps.filter(function (r) {
    return r.mine.length && r.mine[0].fo < 3;
  }).length;
  return {
    pod: pod,
    umaN: Object.keys(use).length,
    Y: Y,
    partial: upto < y1 - 1,
    upto: upto,
    inc: inc,
    spd: spd,
    pulls: PB.length,
    pu: PB.filter(function (b) {
      return b.t == 'U';
    }).length,
    ps: PB.filter(function (b) {
      return b.t == 'S';
    }).length,
    C: C,
    A: C.filter(function (c) {
      return c.g == 'A';
    }).length,
    tiers: tiers,
    won: won,
    top: top,
    topN: top ? use[top] : 0,
    reps: reps.length,
    ms: ms,
    uo: M.U.filter(function (x) {
      return x.own;
    }).length,
    mlb: M.SP.filter(function (x) {
      return x.r == 'SSR' && x.lb == 4;
    }).length,
  };
}
function recapSvg(d) {
  var W = 1080,
    H = 1350,
    P = 72,
    s = '',
    F = "font-family='Inter,Segoe UI,system-ui,sans-serif'";
  var tx = function (x, y, t, sz, w, c, a) {
    return (
      '<text x="' +
      x +
      '" y="' +
      y +
      '" ' +
      F +
      ' font-size="' +
      sz +
      '" font-weight="' +
      (w || 600) +
      '" fill="' +
      (c || '#eef1f5') +
      '"' +
      (a ? ' text-anchor="' + a + '"' : '') +
      '>' +
      t +
      '</text>'
    );
  };
  s +=
    '<rect width="' +
    W +
    '" height="' +
    H +
    '" fill="#0e1115"/><rect x="0" y="0" width="' +
    W +
    '" height="10" fill="#ff6aa9"/>';
  s +=
    tx(P, 128, 'Oishi', 34, 800, '#ff6aa9') +
    tx(P, 205, esc(String(d.Y)) + X(' in review', ' nhìn lại'), 68, 800) +
    tx(
      P,
      250,
      d.partial ? X('Up to ' + fdy(d.upto), 'Tính đến ' + dmy(d.upto)) : X('The whole year', 'Cả năm'),
      24,
      500,
      '#9aa0a8',
    );
  var box = function (x, y, w, h, k, v, sub) {
    return (
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="22" fill="#171b22" stroke="#262b35"/>' +
      tx(x + 28, y + 46, k, 22, 600, '#9aa0a8') +
      tx(x + 28, y + 112, v, 54, 800) +
      (sub ? tx(x + 28, y + 150, sub, 20, 500, '#9aa0a8') : '')
    );
  };
  var bw = (W - P * 2 - 24) / 2;
  s += box(P, 300, bw, 180, X('Champions Meetings', 'Champions Meeting'), d.C.length + '', d.A + ' A Finals');
  s += box(
    P + bw + 24,
    300,
    bw,
    180,
    X('Finals won', 'Chung kết thắng'),
    d.reps ? d.won.length + ' / ' + d.reps : '—',
    d.reps ? X('from your replays', 'theo replay của bạn') : X('connect the replay folder', 'kết nối thư mục replay'),
  );
  s += box(
    P,
    504,
    bw,
    180,
    X('Podium in the final', 'Lên bục chung kết'),
    d.reps ? d.pod + ' / ' + d.reps : '—',
    X('best Uma in the top 3', 'Uma tốt nhất vào top 3'),
  );
  s += box(
    P + bw + 24,
    504,
    bw,
    180,
    X('Umas sent to finals', 'Số Uma đã đi chung kết'),
    d.reps ? d.umaN + '' : '—',
    d.top ? X('most often: ', 'nhiều nhất: ') + esc(d.top) : '',
  );
  // titles row
  s += tx(P, 748, X('Titles earned', 'Danh hiệu giành được'), 26, 800);
  var TC = { plat: '#c59cf5', gold: '#f4c542', silver: '#c9cdea', bronze: '#d49a7b' },
    x = P,
    y = 778;
  d.C.forEach(function (c, i) {
    var t = cmTitleTier(c),
      md = CM_MED[cupKey(c.cup)],
      cx = P + 44 + (i % 8) * 118,
      cy = y + 50 + Math.floor(i / 8) * 142;
    s +=
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="47" fill="none" stroke="' +
      (TC[t] || '#3a404b') +
      '" stroke-width="5"/>' +
      (md
        ? '<image href="' +
          md +
          '" x="' +
          (cx - 40) +
          '" y="' +
          (cy - 40) +
          '" width="80" height="80"' +
          (TC[t] ? '' : ' opacity=".35"') +
          '/>'
        : '') +
      tx(cx, cy + 74, 'CM ' + c.id, 18, 700, '#9aa0a8', 'middle');
  });
  var rows = Math.max(1, Math.ceil(d.C.length / 8)),
    yy = y + rows * 142 + 34;
  s += tx(
    P,
    yy,
    ['plat', 'gold', 'silver', 'bronze']
      .map(function (t) {
        return d.tiers[t] + ' ' + X(TIER_NM[t][0], TIER_NM[t][1]);
      })
      .join('   ·   '),
    24,
    700,
    '#c3c7ce',
  );
  // highlights
  var hy = yy + 60,
    hl = [];
  if (d.won.length)
    hl.push(
      X('Biggest win: ', 'Thắng đậm nhất: ') +
        esc(d.won[0].h.name) +
        ', CM ' +
        d.won[0].c.id +
        ' ' +
        esc(cupKey(d.won[0].c.cup)) +
        ' Cup, +' +
        d.won[0].m.toFixed(2) +
        's',
    );
  if (d.ms) hl.push(d.ms + X(' milestones on your Journey', ' cột mốc trong Hành trình'));
  hl.push(X('Collection now: ', 'Bộ sưu tập hiện tại: ') + d.uo + ' Uma · ' + d.mlb + ' SSR MLB');
  hl.forEach(function (h, i) {
    s +=
      '<circle cx="' +
      (P + 8) +
      '" cy="' +
      (hy + i * 46 - 8) +
      '" r="6" fill="#ff6aa9"/>' +
      tx(P + 28, hy + i * 46, h, 26, 600);
  });
  s += tx(W - P, H - 48, X('Made with Oishi', 'Tạo bằng Oishi'), 20, 600, '#5b6270', 'end');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" width="' +
    W +
    '" height="' +
    H +
    '">' +
    s +
    '</svg>'
  );
}
function renderRecap() {
  var el = $('recap');
  if (!el) return;
  var ys = {};
  M.CMS.forEach(function (c) {
    if (c.r && c.s) ys[dd(c.s).getUTCFullYear()] = 1;
  });
  ys[dd(TODAY).getUTCFullYear()] = 1;
  var yl = Object.keys(ys).map(Number).sort();
  if (RC_Y == null || yl.indexOf(RC_Y) < 0) RC_Y = yl[yl.length - 1];
  var svg = recapSvg(recapData(RC_Y));
  el.innerHTML =
    '<div class="rcb">' +
    (yl.length > 1
      ? '<div class="tabs" id="rcY" style="margin:0">' +
        yl
          .map(function (y) {
            return '<button data-y="' + y + '"' + (y == RC_Y ? ' class="on"' : '') + '>' + y + '</button>';
          })
          .join('') +
        '</div>'
      : '') +
    '<button class="rcsave">' +
    X('Save as image', 'Lưu thành ảnh') +
    '</button></div><div class="rcp">' +
    svg +
    '</div>';
}
function recapSave() {
  var svg = recapSvg(recapData(RC_Y)),
    img = new Image(),
    url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  img.onload = function () {
    var c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    c.getContext('2d').drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    c.toBlob(function (b) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'Oishi_' + RC_Y + '_recap.png';
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 2000);
    }, 'image/png');
  };
  img.src = url;
}
function renderJourney() {
  if (!$('jOut')) return;
  var L = jItems(),
    C = M.CMS.filter(function (c) {
      return c.r;
    }),
    dated = L.filter(function (x) {
      return x.d != null;
    }),
    first = dated.length
      ? Math.min.apply(
          null,
          dated.map(function (x) {
            return x.d;
          }),
        )
      : null;
  $('jStats').innerHTML = [
    [X('Days on the journey', 'Ngày trên hành trình'), first ? N(TODAY - first) : '—'],
    [X('CMs played', 'Số CM đã đá'), C.length],
    [
      'A Finals',
      C.filter(function (c) {
        return c.g == 'A';
      }).length,
    ],
    [
      'Platinum',
      C.filter(function (c) {
        return c.g == 'A' && c.r == 1;
      }).length,
    ],
    [X('Milestones', 'Cột mốc'), L.length],
  ]
    .map(function (x) {
      return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>';
    })
    .join('');
  var types = [];
  L.forEach(function (x) {
    if (types.indexOf(x.type) < 0) types.push(x.type);
  });
  if (jState.t != 'all' && types.indexOf(jState.t) < 0) jState.t = 'all';
  $('jType').innerHTML =
    '<button data-t="all"' +
    (jState.t == 'all' ? ' class="on"' : '') +
    '>' +
    X('All', 'Tất cả') +
    '</button>' +
    types
      .map(function (t) {
        return (
          '<button data-t="' + esc(t) + '"' + (jState.t == t ? ' class="on"' : '') + '>' + esc(jType(t)) + '</button>'
        );
      })
      .join('');
  [].forEach.call($('jView').children, function (b) {
    b.classList.toggle('on', b.dataset.v == jState.v);
  });
  var F = L.filter(function (x) {
      return jState.t == 'all' || x.type == jState.t;
    }),
    D1 = F.filter(function (x) {
      return x.d != null;
    }).sort(function (a, b) {
      return a.d - b.d;
    }),
    U = F.filter(function (x) {
      return x.d == null;
    });
  $('jCount').textContent = X(
    F.length +
      ' milestones · ' +
      F.filter(function (x) {
        return x.you;
      }).length +
      ' written by you',
    F.length +
      ' cột mốc · ' +
      F.filter(function (x) {
        return x.you;
      }).length +
      ' do bạn viết',
  );
  var src = function (x) {
    return (
      '<span class="jsrc' +
      (x.you ? ' you' : '') +
      '">' +
      (x.you ? X('Your note', 'Bạn ghi') : X('Auto', 'Tự động')) +
      '</span>'
    );
  };
  var tag = function (x) {
    return '<span class="jt" style="--jc:' + (JC[x.type] || '#8b93a1') + '">' + esc(jType(x.type)) + '</span>';
  };
  var h = '';
  if (jState.v == 'tb') {
    h =
      '<div class="tw"><table class="jtb"><thead><tr><th>' +
      X('Date', 'Ngày') +
      '</th><th>' +
      X('Type', 'Loại') +
      '</th><th>' +
      X('Milestone', 'Cột mốc') +
      '</th><th>' +
      X('Story', 'Câu chuyện') +
      '</th><th>' +
      X('Source', 'Nguồn') +
      '</th></tr></thead><tbody>' +
      D1.concat(U)
        .map(function (x) {
          return (
            '<tr><td class="nw">' +
            (x.d != null ? fdy(x.d) : '—') +
            '</td><td>' +
            tag(x) +
            '</td><td>' +
            (x.hl ? '★ ' : '') +
            esc(x.t) +
            '</td><td class="mut">' +
            esc(x.s).replace(/\n/g, '<br>') +
            '</td><td>' +
            src(x) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>';
  } else {
    var yr = null;
    D1.forEach(function (x) {
      var y = dd(x.d).getUTCFullYear();
      if (y != yr) {
        if (yr != null) h += '</div>';
        h += '<div class="jyr">' + y + '</div><div class="jl">';
        yr = y;
      }
      var im = x.cm
        ? '<div class="im cm"><img loading="lazy" alt="" src="' +
          UC +
          'champions_meetings/cm-' +
          x.cm +
          '.png" onerror="this.parentNode.remove()"></div>'
        : x.id
          ? '<div class="im">' + fr(x.id, cardImg(x.id)) + '</div>'
          : '';
      h +=
        '<div class="ji' +
        (x.hl ? ' hl' : '') +
        '" style="--jc:' +
        (JC[x.type] || '#8b93a1') +
        '"><i class="dot"></i><div class="bx">' +
        im +
        '<div class="tx"><div class="mt">' +
        fdy(x.d) +
        tag(x) +
        src(x) +
        '</div><div class="tt">' +
        esc(x.t) +
        '</div>' +
        (x.s ? '<div class="jst">' + esc(x.s) + '</div>' : '') +
        '</div></div></div>';
    });
    if (yr != null)
      h +=
        '<div class="ji jnow"><i class="dot"></i><div class="bx"><div class="tx"><div class="mt">' +
        fdy(TODAY) +
        '</div><div class="tt">' +
        X('Today. The story continues…', 'Hôm nay. Câu chuyện vẫn tiếp tục…') +
        '</div></div></div></div></div>';
    if (!D1.length) h = '<p class="mut">' + X('No dated milestones yet.', 'Chưa có cột mốc nào có ngày.') + '</p>';
    if (U.length)
      h +=
        '<div class="jund"><div class="lab">' +
        X('Undated · add a date in the Cột mốc sheet', 'Chưa có ngày · thêm ngày ở sheet Cột mốc') +
        '</div><ul>' +
        U.map(function (x) {
          return '<li>' + tag(x) + ' ' + esc(x.t) + '</li>';
        }).join('') +
        '</ul></div>';
  }
  if (!D.tblCotMoc || !D.tblCotMoc.length)
    h +=
      '<p class="mut" style="margin-top:12px">' +
      X(
        'Tip: add your own milestones in the Cột mốc sheet of Oishi_Main.xlsx.',
        'Mẹo: thêm cột mốc của bạn ở sheet Cột mốc trong Oishi_Main.xlsx.',
      ) +
      '</p>';
  $('jOut').innerHTML = h;
}
/* Trang điện thoại: tạo summary.json, ghi vào thư mục Oishi_phone và đẩy lên GitHub. */
'use strict';

function phoneSummary() {
  var tr =
    D.tblSoCarat.filter(function (r) {
      return num(r['Ngày']) == M.today.d;
    })[0] || {};
  var sup = M.SP.filter(function (x) {
      return x.own;
    }),
    ssr = sup.filter(function (x) {
      return x.r == 'SSR';
    });
  var bn = M.B.filter(function (b) {
    return num(b.e) >= TODAY;
  }).map(function (b) {
    return {
      start: isoD(b.s),
      end: isoD(b.e),
      type: b.t == 'U' ? 'Uma' : 'Support',
      cards: b.c.length
        ? b.c
            .map(function (c) {
              return c.n;
            })
            .join(' + ')
        : b.name,
      pull: !!b.pull,
      pulls: b.lp || 0,
      ids: b.c
        .map(function (c) {
          return c.id;
        })
        .filter(Boolean),
      g: b.g || null,
      est: String(b.src || '').indexOf('Dự kiến') >= 0,
      dot: b.dot || '',
      kb: b.kb || '',
      sure: b.sure,
      mlb: b.mlb,
    };
  });
  var pv = D.tblCM
    .filter(function (r) {
      return num(r['Kết thúc (Global)']) >= TODAY;
    })
    .sort(function (a, b) {
      return a['Bắt đầu (Global)'] - b['Bắt đầu (Global)'];
    })
    .slice(0, 2)
    .map(function (r) {
      return {
        kind: 'CM',
        no: r['CM'],
        name: r['Cup'] || '',
        track: [r['Trường đua'], r['Mặt sân'], r['Mét'] ? r['Mét'] + 'm' : ''].filter(Boolean).join(' · '),
        start: isoD(r['Bắt đầu (Global)']),
        end: isoD(r['Kết thúc (Global)']),
        sched: (cmSched(r) || []).map(function (x) {
          return [x[0], dd(x[1]).toISOString().slice(0, 16)];
        }),
      };
    });
  var lh = D.tblLoH
    .filter(function (r) {
      return num(r['Kết thúc (Global)']) >= TODAY;
    })
    .sort(function (a, b) {
      return a['Bắt đầu (Global)'] - b['Bắt đầu (Global)'];
    })[0];
  if (lh)
    pv.push({
      kind: 'LoH',
      no: lh['LoH'],
      name: 'League of Heroes',
      track: [lh['Trường đua'], lh['Mặt sân'], lh['Mét'] ? lh['Mét'] + 'm' : ''].filter(Boolean).join(' · '),
      start: isoD(lh['Bắt đầu (Global)']),
      end: isoD(lh['Kết thúc (Global)']),
    });
  pv.sort(function (a, b) {
    return a.start < b.start ? -1 : 1;
  });
  return {
    generated: isoT(Date.now()),
    excel_saved: lastMod ? isoT(lastMod) : null,
    game_data: D && D.src == 'json' && D.savedMs ? isoT(D.savedMs) : null,
    carat: Math.round(M.today.bal),
    ticket_uma: num(tr['Ticket Uma còn']),
    ticket_sup: num(tr['Ticket Support còn']),
    uma_owned: M.U.filter(function (x) {
      return x.own;
    }).length,
    uma_global: M.U.length,
    uma_5star: M.U.filter(function (x) {
      return x.sao == 5;
    }).length,
    sup_total: sup.length,
    sup_mlb: sup.filter(function (x) {
      return x.lb == 4;
    }).length,
    ssr_total: ssr.length,
    ssr_mlb: ssr.filter(function (x) {
      return x.lb == 4;
    }).length,
    neg_day: M.neg ? isoD(M.neg.d) : null,
    low6: M.low ? { day: isoD(M.low.d), bal: Math.round(M.low.bal) } : null,
    ranks: D.ranks || {},
    next_pull:
      bn.filter(function (b) {
        return b.pull;
      })[0] || null,
    banners: bn.slice(0, 8),
    log: typeof nhPhoneLog == 'function' ? nhPhoneLog() : null,
    /* đầu vào cho bộ tính trên điện thoại (đã bỏ ghi chú và cột mốc: trang công khai) */
    eng: D && D.eng && typeof phoneEng == 'function' ? phoneEng(D.eng) : null,
    goals: [],
    pvp: pv,
    new_items: [],
    series: (function () {
      var o = [];
      for (var k = 0; k <= 182; k += 7) {
        var b = null;
        M.S.forEach(function (r) {
          if (r.d <= TODAY + k) b = r;
        });
        if (b) o.push([isoD(TODAY + k), Math.round(b.bal)]);
      }
      return o;
    })(),
    types: (function () {
      var o = {};
      M.SP.filter(function (x) {
        return x.r == 'SSR';
      }).forEach(function (x) {
        var t = x.type || '?';
        o[t] = o[t] || [0, 0];
        o[t][1]++;
        if (x.own) o[t][0]++;
      });
      return o;
    })(),
    cm: (function () {
      var seen = {};
      return M.CMS.filter(function (c) {
        return c.r;
      })
        .sort(function (a, b) {
          return a.id - b.id;
        })
        .map(function (c) {
          var t = typeof cmTitleTier == 'function' ? cmTitleTier(c) : '',
            k = typeof cupKey == 'function' ? cupKey(c.cup) : '',
            key = k + '|' + t,
            st = t && t != 'part' && seen[key];
          if (t && t != 'part') seen[key] = 1;
          return { id: c.id, cup: c.cup, g: c.g, r: c.r, t: t, s: st ? 1 : 0 };
        });
    })(),
    cmt: (function () {
      var L = M.CMS.filter(function (c) {
        return c.r && typeof cmTitleTier == 'function' && cmTitleTier(c) != 'part';
      }).sort(function (a, b) {
        return a.id - b.id;
      });
      var c = L[L.length - 1];
      if (!c) return null;
      var k = cupKey(c.cup),
        all = L.filter(function (x) {
          return cupKey(x.cup) == k && cmTitleTier(x) == cmTitleTier(c);
        });
      return {
        id: c.id,
        cup: k,
        g: c.g,
        r: c.r,
        t: cmTitleTier(c),
        s: all.length > 1 ? 1 : 0,
        med: (window.CM_MED || {})[k] || null,
      };
    })(),
    v: 3,
    today: isoD(TODAY),
    np: (function () {
      var p = M.pulls.filter(function (x) {
        return Math.max.apply(null, x.ev.length ? x.ev : [x.nt]) >= TODAY;
      })[0];
      if (!p) return null;
      return {
        name: p.c.length
          ? p.c
              .map(function (c) {
                return c.n;
              })
              .join(' + ')
          : p.name,
        type: p.t == 'U' ? 'Uma' : 'Support',
        start: isoD(p.s),
        end: isoD(p.e),
        days: (p.ev.length ? p.ev : [p.nt]).map(isoD),
        pulls: p.lp || 0,
        free: p.free || 0,
        cost: Math.round(p.cost || 0),
        before: p.before == null ? null : Math.round(p.before),
        after: p.after == null ? null : Math.round(p.after),
        ids: p.c
          .filter(function (c) {
            return c.tgt && c.id;
          })
          .map(function (c) {
            return c.id;
          })
          .concat(
            p.c
              .filter(function (c) {
                return !c.tgt && c.id;
              })
              .map(function (c) {
                return c.id;
              }),
          )
          .slice(0, 4),
        g: p.g || null,
        sure: p.sure,
        mlb: p.mlb,
      };
    })(),
    events: (D.tblEvent || [])
      .map(function (r) {
        return {
          d: num(r['Bắt đầu']),
          n: r['Event'],
          c: (num(r['Carat nhận ngay']) || 0) + (num(r['Carat trong event']) || 0),
          tu: num(r['Ticket Uma']) || 0,
          ts: num(r['Ticket Support']) || 0,
          est: r['Nguồn ngày'] == 'Dự kiến',
        };
      })
      .filter(function (e) {
        return e.d != null && e.d >= TODAY && e.d <= TODAY + 14 && (e.c || e.tu || e.ts);
      })
      .sort(function (a, b) {
        return a.d - b.d || b.c - a.c;
      })
      .map(function (e) {
        return { day: isoD(e.d), name: e.n, carat: e.c, tu: e.tu, ts: e.ts, est: e.est };
      }),
    x: phExtras(),
  };
}

/* ===== Ảnh cho trang điện thoại (v4): banner art, chân dung trong khung, logo event, SSR miễn phí =====
   Trang điện thoại không có bảng tra ảnh, nên dashboard gửi sẵn đường dẫn ảnh trong summary.json. */
function phCard(c, t) {
  if (!c || !c.id) return null;
  var id = c.id,
    o = { id: id, n: nm(c), t: t, r: (rarOf(id) || '').split(' ')[0], own: c.own == 'Có' ? 1 : 0 };
  if (t == 'U') {
    var L = ucUma(id);
    o.img = L ? L[0] : null;
    o.fg = L ? L[1] : null;
    o.fb = umaRemote(id);
  } else {
    o.img = ucSup(id);
    o.fb = supRemote(id);
    var x = cardTy(id);
    if (x) {
      o.ty = tyIdx(x.type);
      if (x.own && x.lb != null) o.lb = x.lb;
    }
  }
  return o;
}
function phArt(b) {
  if (b.src == 'Dự kiến') return null; /* chưa có ở Global: ảnh có sẵn là bản Nhật/Hàn */
  return ucArt(b.id) || (b.g ? GT + 'en/gacha/img_bnr_gacha_' + b.g + '.png' : null);
}
function phMain(b) {
  var cs = b.c.filter(function (c) {
      return c.id;
    }),
    main = cs.filter(function (c) {
      return c.tgt;
    });
  if (!main.length) main = cs.slice(0, 3);
  return {
    main: main.slice(0, 4).map(function (c) {
      return phCard(c, b.t);
    }),
    also: cs
      .filter(function (c) {
        return main.indexOf(c) < 0;
      })
      .map(nm),
  };
}
function phExtras() {
  /* banner trong 45 ngày tới, gom theo ngày bắt đầu */
  var L = M.B.filter(function (b) {
      return num(b.e) >= TODAY && num(b.s) <= TODAY + 45;
    }).sort(function (a, b) {
      return a.s - b.s || (a.t == 'U' ? -1 : 1);
    }),
    G = [];
  L.forEach(function (b) {
    var g = G.filter(function (x) {
      return x.sN == b.s;
    })[0];
    if (!g) G.push((g = { sN: b.s, s: isoD(b.s), e: isoD(b.e), art: null, items: [] }));
    if (b.e > dn0(g.e)) g.e = isoD(b.e);
    if (!g.art) g.art = phArt(b);
    var m = phMain(b);
    g.items.push({
      t: b.t,
      pull: b.pull ? 1 : 0,
      lp: b.lp || 0,
      cost: b.lt != null ? b.lt * 150 : null,
      free: b.free || 0,
      sure: b.sure,
      mlb: b.mlb,
      nr: b.nr || '',
      est: b.src == 'Dự kiến' ? 1 : 0,
      main: m.main,
      also: m.also,
    });
  });
  G.forEach(function (g) {
    delete g.sN;
  });
  /* lần pull kế tiếp */
  var p = M.pulls.filter(function (x) {
    return Math.max.apply(null, x.ev.length ? x.ev : [x.nt]) >= TODAY;
  })[0];
  var np = p ? { art: phArt(p), main: phMain(p).main } : null;
  /* event 14 ngày tới, kèm logo và SSR miễn phí nếu có */
  var SE = typeof UCM != 'undefined' ? UCM.SE : {};
  var ev = evList(TODAY, TODAY + 15).map(function (e) {
    var x = SE[e.n],
      o = { day: isoD(e.d), name: e.n, carat: e.c, tu: e.tu, ts: e.ts, est: e.est ? 1 : 0 };
    if (x) {
      if (x[0]) o.logo = UC + (x[0].indexOf('/') > 0 ? x[0] : 'story_events/' + x[0]);
      if (x[1])
        o.free = x[1]
          .split(',')
          .map(Number)
          .map(function (id) {
            var y =
              M.SP.filter(function (z) {
                return z.id == id;
              })[0] || {};
            return phCard({ id: id, n: y.c || y.n || '', own: y.own ? 'Có' : '' }, 'S');
          });
    }
    return o;
  });
  /* kế hoạch pull 6 tháng (giống trang Plan) */
  var plan = M.pulls
    .filter(function (q) {
      return q.ntx <= TODAY + 183 && Math.max.apply(null, q.ev.length ? q.ev : [q.nt]) >= TODAY;
    })
    .map(function (q) {
      var m = phMain(q).main[0];
      return {
        k: scnKey(q),
        name: bnName(q),
        t: q.t,
        days: (q.ev.length ? q.ev : [q.nt]).map(isoD),
        cost: Math.round(q.cost || 0),
        after: q.after == null ? null : Math.round(q.after),
        img: m ? m.t == 'U' ? m.fb : m.img || m.fb : null,
      };
    });
  /* banner chưa định pull trong 45 ngày tới, để thử kịch bản trên điện thoại */
  var other = M.B.filter(function (b) {
    return !b.pull && num(b.s) >= TODAY && num(b.s) <= TODAY + 45;
  }).map(function (b) {
    return { k: scnKey(b), name: bnName(b), t: b.t, day: isoD(b.s), est: scnEst(b) };
  });
  /* thu chi 12 tháng (sheet Tháng) */
  var t0 = dd(TODAY),
    m0 = Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth(), 1) / 864e5 + 25569;
  var monthly = M.TH.filter(function (r) {
    return r['Tháng'] >= m0;
  })
    .slice(0, 12)
    .map(function (r) {
      return [isoD(r['Tháng']), Math.round(num(r['Tổng thu']) || 0), Math.round(num(r['Chi (carat)']) || 0)];
    });
  /* phân tích chung kết từ replay đã nạp trên PC */
  var an = null,
    ids = Object.keys(typeof RACES != 'undefined' ? RACES : {});
  if (ids.length) {
    var sty = {},
      fin = 0,
      won = 0,
      gaps = [];
    ids.forEach(function (id) {
      var R = RACES[id],
        H = R.horses.slice().sort(function (a, b) {
          return a.fo - b.fo;
        }),
        mine = H.filter(function (h) {
          return h.mine;
        });
      if (!mine.length) return;
      fin++;
      if (mine[0].fo == 0) won++;
      else if (mine[0].t != null && H[0].t != null) gaps.push(mine[0].t - H[0].t);
      mine.forEach(function (h) {
        var k = h.rs || 0,
          a = (sty[k] = sty[k] || { n: 0, w: 0, p: 0, f: 0 });
        a.n++;
        if (h.fo == 0) a.w++;
        if (h.fo < 3) a.p++;
        a.f += h.fo + 1;
      });
    });
    an = {
      n: fin,
      won: won,
      gap: gaps.length
        ? Math.round(
            (gaps.reduce(function (a, b) {
              return a + b;
            }, 0) /
              gaps.length) *
              100,
          ) / 100
        : null,
      sty: Object.keys(sty).map(function (k) {
        var a = sty[k];
        return [RSTY[k] ? RSTY[k][0] : '?', a.n, a.w, a.p, Math.round((a.f / a.n) * 10) / 10];
      }),
    };
  }
  return { banners: G, np: np, events: ev, plan: plan, other: other, monthly: monthly, an: an };
}
function dn0(iso) {
  return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5 + 25569;
}
/* ===== Token GitHub (localStorage 'oishi-gh', chỉ trong trình duyệt này) ===== */
var GH_KEY = 'oishi-gh';
var GH_DEFAULT = { repo: 'tutruongg1/oishi', branch: 'main', token: '' };

function ghConf() {
  try {
    return Object.assign({}, GH_DEFAULT, JSON.parse(localStorage.getItem(GH_KEY) || '{}'));
  } catch (e) {
    return Object.assign({}, GH_DEFAULT);
  }
}

function phoneNote(m, bad, keep) {
  var t = document.getElementById('phoneMsg');
  if (!t) {
    t = document.createElement('div');
    t.id = 'phoneMsg';
    document.body.appendChild(t);
  }
  t.className = bad ? 'bad' : '';
  t.innerHTML = m;
  t.hidden = false;
  clearTimeout(t._h);
  if (!keep)
    t._h = setTimeout(function () {
      t.hidden = true;
    }, 12000);
  return t;
}

/* Chuỗi UTF-8 -> base64 (GitHub API cần base64) và ngược lại */
function b64enc(str) {
  var bytes = new TextEncoder().encode(str), bin = '';
  for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64dec(b64) {
  var bin = atob(String(b64 || '').replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* Bảng nhập token lần đầu */
function ghSetup(then) {
  var cf = ghConf();
  var t = phoneNote(
    '<b>' + X('Publish to the phone page in one click', 'Đẩy lên trang điện thoại bằng một cú bấm') + '</b>' +
      '<ol class="ghs"><li>' +
      X('Open ', 'Mở ') +
      '<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → Fine-grained token</a>.</li><li>' +
      X('Repository access: <b>Only select repositories</b> → <b>', 'Repository access: <b>Only select repositories</b> → <b>') +
      esc(cf.repo) + '</b>.</li><li>' +
      X('Permissions → Repository → <b>Contents: Read and write</b>. Generate and copy the token.', 'Permissions → Repository → <b>Contents: Read and write</b>. Bấm Generate rồi copy token.') +
      '</li></ol><div class="ghrow"><input id="ghTok" type="password" autocomplete="off" placeholder="github_pat_…">' +
      '<button class="btn p" id="ghSave">' + X('Save', 'Lưu') + '</button><button class="btn" id="ghSkip">' + X('Not now', 'Để sau') + '</button></div>' +
      '<small class="mut">' + X('The token stays in this browser only. It can only change the files of ', 'Token chỉ lưu trong trình duyệt này và chỉ sửa được file của repo ') + esc(cf.repo) + '.</small>',
    0, 1
  );
  t.querySelector('#ghSave').onclick = function () {
    var v = t.querySelector('#ghTok').value.trim();
    if (!v) return;
    cf.token = v;
    localStorage.setItem(GH_KEY, JSON.stringify(cf));
    t.hidden = true;
    if (then) then();
  };
  t.querySelector('#ghSkip').onclick = function () {
    localStorage.setItem(GH_KEY, JSON.stringify(Object.assign(cf, { skip: 1 })));
    t.hidden = true;
  };
}

/* Bản đầu vào bộ tính gửi lên trang điện thoại: không bao giờ có chữ tự do (ghi chú, câu chuyện, link) */
function phoneEng(e) {
  var strip = function (rows, cols) {
    return (rows || []).map(function (r) {
      var o = Object.assign({}, r);
      cols.forEach(function (c) {
        if (c in o) o[c] = null;
      });
      return o;
    });
  };
  var o = Object.assign({}, e);
  o.nhBalance = strip(e.nhBalance, ['Note']);
  o.nhCup = strip(e.nhCup, ['Note', 'Link']);
  o.nhMilestone = [];
  o.tblChangelog = [];
  /* carat event theo ngày trả: điện thoại chỉ cần ngày + carat */
  o.dmEventPay = (e.dmEventPay || []).map(function (r) {
    return { 'Pay Date': r['Pay Date'], Carats: r.Carats };
  });
  return typeof OE != 'undefined' ? OE.pack(o) : o;
}
/* ===== Tự đồng bộ trang điện thoại (từ 11/12/2026) =====
   Mỗi lần mở dashboard (và sau mỗi lần Log), dashboard tự so trang điện thoại trên GitHub với bản trên máy:
   - code: dựng lại js/oishi_core.js từ dashboard/js + data (thay cho script tạo bản gộp cũ) và lấy Oishi_phone\index.html;
   - dữ liệu: summary.json.
   Chỉ file nào khác mới được đẩy, tất cả trong MỘT commit (trang điện thoại không bao giờ có nửa cũ nửa mới).
   index.html được đóng dấu <meta name="oishi-build"> + oishi_core.js?v=<build>, summary.json mang cùng build:
   điện thoại thấy build khác thì tự tải lại bản mới. Nút "Phone" vẫn bấm được để đồng bộ ngay. */
var CORE_ORDER = ['js/13_engine.js', 'data/text_en.js', 'data/gametora_banners.js', 'data/ucm_map.js', 'js/01_excel.js', 'js/02_common.js',
  'js/03_home.js', 'js/04_banners.js', 'js/05_cm.js', 'js/07_plan.js', 'js/08_collection.js', 'js/09_journey.js', 'js/10_phone.js', 'js/16_settings.js', 'js/90_phone_calc.js'];
var CORE_HEAD = '/* oishi_core.js — bộ tính Oishi cho trang điện thoại. TẠO TỰ ĐỘNG từ dashboard/js (13_engine, 01_excel, 02_common, 03-05, 07-10) + data; không sửa tay. */\n(function () {\nvar lastMod = null, handle = null;\n';
var SYNC_KEY = 'oishi-sync', SYNC_busy = 0, SYNC_again = null, SYNC_tmr = null, SYNC_st = null;

async function fsGet(dir, path) {
  var parts = path.split('/'), name = parts.pop();
  for (var i = 0; i < parts.length; i++) dir = await dir.getDirectoryHandle(parts[i]);
  return await (await (await dir.getFileHandle(name)).getFile()).text();
}
async function fsPut(dir, path, text) {
  var old = null;
  try { old = await fsGet(dir, path); } catch (e) {}
  if (old === text) return;
  var parts = path.split('/'), name = parts.pop();
  for (var i = 0; i < parts.length; i++) dir = await dir.getDirectoryHandle(parts[i], { create: true });
  var w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(text);
  await w.close();
}
async function permOk(h, ask) {
  if (!h) return null;
  try {
    if ((await h.queryPermission({ mode: 'readwrite' })) == 'granted') return h;
    if (ask && (await h.requestPermission({ mode: 'readwrite' })) == 'granted') return h;
  } catch (e) {}
  return null;
}
function hexOf(buf) {
  return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
}
/* sha của "blob" git: so được với cây thư mục trên GitHub mà không phải tải file về */
async function blobSha(text) {
  var b = new TextEncoder().encode(text), h = new TextEncoder().encode('blob ' + b.length + '\0'), all = new Uint8Array(h.length + b.length);
  all.set(h);
  all.set(b, h.length);
  return hexOf(await crypto.subtle.digest('SHA-1', all));
}
function normIndex(html) {
  return html.replace(/<meta name="oishi-build"[^>]*>\n?/, '').replace(/js\/oishi_core\.js\?v=\w+/, 'js/oishi_core.js');
}
function stampIndex(html, build) {
  return html.replace('<head>', '<head>\n<meta name="oishi-build" content="' + build + '">').replace('src="js/oishi_core.js"', 'src="js/oishi_core.js?v=' + build + '"');
}
/* Đọc code trang điện thoại trên máy. ask = đang có cú bấm chuột nên được xin lại quyền thư mục. */
async function phoneCode(ask) {
  var root = null, pdir = null, core = null, index = null;
  if (typeof nrDir == 'function') root = await nrDir(ask ? 1 : 0).catch(function () { return null; });
  if (root) pdir = await root.getDirectoryHandle('Oishi_phone').catch(function () { return null; });
  if (!pdir) pdir = await permOk(await idb.get('phoneDir').catch(function () { return null; }), ask);
  if (root) {
    try {
      var dash = await root.getDirectoryHandle('dashboard'), out = CORE_HEAD;
      for (var i = 0; i < CORE_ORDER.length; i++) out += await fsGet(dash, CORE_ORDER[i]);
      core = out + '})();\n';
    } catch (e) {
      console.warn('oishi_core build', e);
    }
  }
  if (pdir) {
    if (!core) core = await fsGet(pdir, 'js/oishi_core.js').catch(function () { return null; });
    index = await fsGet(pdir, 'index.html').catch(function () { return null; });
  }
  return { pdir: pdir, core: core, index: index, built: !!(root && core) };
}
async function ghApi(cf, method, path, body) {
  var r = await fetch('https://api.github.com/repos/' + cf.repo + '/' + path, {
    method: method,
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + cf.token, Accept: 'application/vnd.github+json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    var e = new Error(path.split('/')[1] + ': HTTP ' + r.status);
    e.status = r.status;
    throw e;
  }
  return r.json();
}
function syncChip(s, info) {
  SYNC_st = [s, info];
  var b = document.getElementById('btnPhone');
  if (!b) return;
  var t = info && info.at ? new Date(info.at) : null, hm = t ? ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) : '';
  var L = {
    ok: [X('Phone ✓ ', 'Điện thoại ✓ ') + hm, X('The phone page matches this PC (code and data). Checked ', 'Trang điện thoại khớp với PC (code và dữ liệu). Kiểm tra lúc ') + hm + X('. Click to check again.', '. Bấm để kiểm tra lại.')],
    busy: [X('Syncing phone…', 'Đang đồng bộ…'), ''],
    data: [X('Phone ✓ data ', 'Điện thoại ✓ dữ liệu ') + hm, X('Data is synced. Click once to also sync code changes (the browser asks to allow the Oishi folder).', 'Dữ liệu đã đồng bộ. Bấm một lần để đồng bộ cả code (trình duyệt sẽ hỏi quyền thư mục Oishi).')],
    ask: [X('Sync phone', 'Đồng bộ điện thoại'), X('Click to link GitHub so the phone page updates by itself.', 'Bấm để nối GitHub, sau đó trang điện thoại tự cập nhật.')],
    err: [X('Phone sync failed', 'Đồng bộ lỗi'), (info && info.msg) || ''],
  }[s];
  b.innerHTML = '<span class="sd ' + s + '"></span>' + esc(L[0]);
  b.title = L[1];
  b.classList.toggle('nudge', s == 'data' || s == 'err');
}
function phoneSyncSoon(ms) {
  clearTimeout(SYNC_tmr);
  SYNC_tmr = setTimeout(function () { phoneSync({}); }, ms || 4000);
}
async function phoneSync(opt) {
  opt = opt || {};
  if (!D || !M) return;
  var cf = ghConf();
  if (!cf.token) return syncChip('ask');
  if (SYNC_busy) {
    SYNC_again = opt;
    return;
  }
  SYNC_busy = 1;
  syncChip('busy');
  var st = {};
  try { st = JSON.parse(localStorage.getItem(SYNC_KEY) || '{}'); } catch (e) {}
  try {
    var f = await phoneCode(opt.ask), files = {}, build = null;
    if (f.core && f.index) {
      var idx0 = normIndex(f.index);
      build = hexOf(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(idx0 + '\n' + f.core))).slice(0, 10);
      files['js/oishi_core.js'] = f.core;
      files['index.html'] = stampIndex(idx0, build);
    }
    var S = phoneSummary(), gen = S.generated;
    S.build = build || st.build || null;
    /* "generated" đổi mỗi lần tạo: so dữ liệu với giờ của lần đẩy trước để không commit khi không có gì mới */
    S.generated = st.gen || gen;
    var sameTxt = JSON.stringify(S);
    for (var tries = 0; tries < 3; tries++) {
      var ref = await ghApi(cf, 'GET', 'git/ref/heads/' + cf.branch), head = ref.object.sha;
      var cm = await ghApi(cf, 'GET', 'git/commits/' + head);
      var tree = await ghApi(cf, 'GET', 'git/trees/' + cm.tree.sha + '?recursive=1'), rs = {};
      tree.tree.forEach(function (t) { rs[t.path] = t.sha; });
      var put = [], txt = null;
      for (var p in files) if ((await blobSha(files[p])) != rs[p]) put.push(p);
      if ((await blobSha(sameTxt)) != rs['summary.json']) {
        S.generated = gen;
        txt = JSON.stringify(S);
        files['summary.json'] = txt;
        put.push('summary.json');
      }
      if (!put.length) break;
      var nt = await ghApi(cf, 'POST', 'git/trees', {
        base_tree: cm.tree.sha,
        tree: put.map(function (p) { return { path: p, mode: '100644', type: 'blob', content: files[p] }; }),
      });
      var nc = await ghApi(cf, 'POST', 'git/commits', { message: 'Oishi: auto sync ' + isoT(Date.now()) + ' (' + put.join(', ') + ')', tree: nt.sha, parents: [head] });
      try {
        await ghApi(cf, 'PATCH', 'git/refs/heads/' + cf.branch, { sha: nc.sha });
      } catch (e) {
        if (e.status == 422 || e.status == 409) { S.generated = st.gen || gen; delete files['summary.json']; continue; } /* máy khác vừa ghi (vd Log): đọc lại */
        throw e;
      }
      if (txt) st.gen = gen;
      break;
    }
    if (build) st.build = build;
    /* file dashboard trên máy đã đổi so với lúc mở trang (vd vừa cài bản mới): nhắc F5 */
    if (f.built) {
      if (!window.PAGE_BUILD) window.PAGE_BUILD = build;
      else if (window.PAGE_BUILD != build && !window.PAGE_TOLD) {
        window.PAGE_TOLD = 1;
        phoneNote(X('The dashboard files on this PC changed. Press <b>F5</b> to load the new version (the phone page already has it).', 'File dashboard trên máy vừa đổi. Bấm <b>F5</b> để dùng bản mới (trang điện thoại đã có bản mới).'), 0, 1);
      }
    }
    st.at = Date.now();
    localStorage.setItem(SYNC_KEY, JSON.stringify(st));
    /* giữ thư mục Oishi_phone trên máy giống hệt GitHub (để luôn có bản sao trên máy) */
    if (f.pdir) {
      try {
        if (f.built) await fsPut(f.pdir, 'js/oishi_core.js', f.core);
        if (files['index.html']) await fsPut(f.pdir, 'index.html', files['index.html']);
        if (files['summary.json']) await fsPut(f.pdir, 'summary.json', files['summary.json']);
      } catch (e) {}
    }
    syncChip(f.built || (build && st.build == build) ? 'ok' : 'data', st);
    if (opt.manual) phoneNote(f.built ? X('The phone page matches this PC.', 'Trang điện thoại đã khớp với PC.') : X('Data synced. Allow the Oishi folder to sync code too.', 'Đã đồng bộ dữ liệu. Cho phép thư mục Oishi để đồng bộ cả code.'));
  } catch (e) {
    if (e.status == 401 || e.status == 403) {
      cf.token = '';
      localStorage.setItem(GH_KEY, JSON.stringify(cf));
      syncChip('err', { msg: X('GitHub refused the token (expired or wrong permission). Click to enter a new one.', 'GitHub từ chối token (hết hạn hoặc thiếu quyền). Bấm để nhập token mới.') });
    } else syncChip('err', { msg: e.message });
  } finally {
    SYNC_busy = 0;
    if (SYNC_again) {
      var o = SYNC_again;
      SYNC_again = null;
      phoneSync(o);
    }
  }
}
/* Bấm nút: đồng bộ ngay (được xin quyền thư mục). Shift + bấm: nhập lại token. Chưa có token: hỏi token. */
function exportPhone(ev) {
  var cf = ghConf();
  if ((ev && ev.shiftKey) || !cf.token) return ghSetup(function () { phoneSync({ ask: 1, manual: 1 }); });
  phoneSync({ ask: 1, manual: 1 });
}
/* ======================================================================
   v4.1 — Settings dễ nhìn + ô nhập chỉn chu. DÙNG CHUNG cho PC (tab Settings trong Log)
   và trang điện thoại (được gộp vào oishi_core.js).
   - 5 nhóm: Thứ hạng & thưởng, Thu nhập hằng tháng, Pull & pity, Carat trả phí, Nâng cao (gập sẵn).
   - Nhãn bằng lời thường; tên kỹ thuật (CMRank…) chỉ hiện khi rê chuột.
   - Điều khiển theo kiểu giá trị: công tắc, nút phân đoạn, ô số có nút −/+, % cho tỉ lệ.
   - Mục khác giá trị Excel: vạch hồng + "Excel: x · ↺". Nút "Chỉ mục đã đổi", "Đặt lại tất cả".
   - Thanh tác động: số dư cuối sổ và thấp nhất từ hôm nay, so với khi dùng đúng giá trị Excel.
   Dữ liệu vẫn lưu ở nhap.json → cfg [{k:"S:Name"|"C:Name", v, at, del}] như v4.0 (chỉ số và lựa chọn).
   ====================================================================== */
var OST = (function () {
  /* ---------- danh mục các mục ---------- */
  var YN = [['Yes'], ['No']];
  var G = [
    { id: 'rank', en: 'Ranks & rewards', vi: 'Thứ hạng & thưởng', items: [
      { k: 'S:RankMode', t: 'seg', en: 'Rank for future CM / LoH', vi: 'Hạng cho kỳ CM / LoH chưa ghi',
        o: [['Fixed', 'Fixed', 'Cố định'], ['Most frequent', 'My usual', 'Theo lịch sử']] },
      { k: 'S:CMRank', t: 'sel', en: 'CM rank', vi: 'Hạng CM', par: 'S:RankMode', on: 'Fixed' },
      { k: 'S:LoHRank', t: 'sel', en: 'LoH rank', vi: 'Hạng LoH', par: 'S:RankMode', on: 'Fixed' },
      { k: 'S:ClubRank', t: 'sel', en: 'Club rank', vi: 'Hạng Club' },
      { k: 'S:TeamTrialsClass', t: 'sel', en: 'Team Trials class', vi: 'Hạng Team Trials' },
    ] },
    { id: 'inc', en: 'Monthly income', vi: 'Thu nhập hằng tháng', items: [
      { k: 'S:IncludeMisc', t: 'sw', en: 'Small rewards (missions, mini events)', vi: 'Thu nhập lặt vặt (nhiệm vụ, sự kiện nhỏ)' },
      { k: 'C:MiscMonthly', t: 'num', u: ['carats / month', 'carat / tháng'], en: 'Estimated amount', vi: 'Ước tính', par: 'S:IncludeMisc', on: 'Yes', min: 0 },
      { k: 'S:IncludeTrainingPass', t: 'sw', en: 'Training Pass (free part)', vi: 'Training Pass (phần miễn phí)' },
      { k: 'C:TrainingPassStart', t: 'date', en: 'Counted from', vi: 'Tính từ ngày', par: 'S:IncludeTrainingPass', on: 'Yes' },
      { k: 'C:TrainingPassDay', t: 'step', en: 'Reward day of the month', vi: 'Ngày nhận trong tháng', par: 'S:IncludeTrainingPass', on: 'Yes', min: 1, max: 28 },
      { k: 'C:TrainingPassCarats', t: 'num', u: ['carats', 'carat'], en: 'Carats per month', vi: 'Carat mỗi tháng', par: 'S:IncludeTrainingPass', on: 'Yes', min: 0 },
      { k: 'C:TrainingPassTickets', t: 'step', en: 'Tickets of each kind', vi: 'Ticket mỗi loại', par: 'S:IncludeTrainingPass', on: 'Yes', min: 0, max: 20 },
      { k: 'S:ShopUmaTickets', t: 'step', en: 'Uma tickets from the shop', vi: 'Ticket Uma đổi ở shop', min: 0, max: 9 },
      { k: 'S:ShopSupportTickets', t: 'step', en: 'Support tickets from the shop', vi: 'Ticket Support đổi ở shop', min: 0, max: 9 },
      { k: 'S:MonthlyAdjust', t: 'num', u: ['carats', 'carat'], en: 'Monthly correction', vi: 'Điều chỉnh hằng tháng', neg: 1 },
    ] },
    { id: 'pull', en: 'Pulls & pity', vi: 'Pull & pity', items: [
      { k: 'S:UmaPity', t: 'step', en: 'Default pity on Uma banners', vi: 'Pity mặc định banner Uma', min: 0, max: 5 },
      { k: 'S:SupportPity', t: 'step', en: 'Default pity on Support banners', vi: 'Pity mặc định banner Support', min: 0, max: 5 },
      { k: 'S:PayDay', t: 'seg', en: 'Take carats on', vi: 'Trừ carat vào',
        o: [['First day', 'First day', 'Ngày đầu'], ['Last day', 'Last day', 'Ngày cuối']] },
      { k: 'S:UmaRate', t: 'pct', en: 'Rate-up Uma chance per pull', vi: 'Tỉ lệ ra Uma rate-up mỗi lượt' },
      { k: 'S:SupportRate', t: 'pct', en: 'Rate-up Support chance per pull', vi: 'Tỉ lệ ra Support rate-up mỗi lượt' },
    ] },
    { id: 'paid', en: 'Paid carats', vi: 'Carat trả phí', items: [
      { k: 'S:DiscountedPaidPulls', t: 'sw', en: 'Daily discounted pull (50 paid carats)', vi: 'Lượt giảm giá mỗi ngày (50 carat trả phí)' },
      { k: 'S:FullPricePaidPulls', t: 'sw', en: 'Use paid carats when free carats run out', vi: 'Dùng carat trả phí khi hết carat miễn phí' },
    ] },
    { id: 'adv', en: 'Advanced', vi: 'Nâng cao', adv: 1, items: [
      { k: 'S:LedgerDays', t: 'num', u: ['days', 'ngày'], en: 'Ledger length', vi: 'Độ dài sổ carat', min: 30 },
      { k: 'S:CycleStart', t: 'date', blank: 1, en: 'Last 50-day gift', vi: 'Lần nhận quà 50 ngày gần nhất' },
    ] },
  ];
  /* Hằng số game: bảng gọn trong nhóm Nâng cao */
  var GAME = [
    ['C:CaratsPerPull', 'Carats per pull', 'Giá 1 lượt'],
    ['C:PityPulls', 'Pulls to pity', 'Số lượt tới pity'],
    ['C:DailyLogin', 'Daily login', 'Đăng nhập mỗi ngày'],
    ['C:MondayBonus', 'Monday bonus', 'Thưởng thứ Hai'],
    ['C:MonthlyGift', 'Gift on the 1st', 'Quà ngày 1'],
    ['C:HolidayGift', 'Feb 14 / Mar 14 gift', 'Quà 14/2 và 14/3'],
    ['C:CycleGift', '50-day gift', 'Quà 50 ngày'],
    ['C:CycleDays', 'Gift cycle (days)', 'Chu kỳ quà (ngày)'],
    ['C:DailyPaidCost', 'Discounted pull cost', 'Giá lượt giảm giá'],
  ];
  var S = { only: false, adv: false, last: null, pend: null, memo: null, arm: false };
  var tx = function (it) { return X(it.en, it.vi); };

  /* ---------- dữ liệu ---------- */
  function rows(eng, p) {
    return (eng && (p == 'S:' ? eng.nhSetting : eng.nhConstant)) || [];
  }
  function xlRow(eng, k) {
    return rows(eng, k.slice(0, 2)).filter(function (r) { return String(r.Name) == k.slice(2); })[0] || null;
  }
  function wOf(nh, k) {
    return ((nh && nh.cfg) || []).filter(function (x) { return x.k == k; })[0] || null;
  }
  function same(a, b) {
    if ((a == null || a === '') && (b == null || b === '')) return true;
    if (a == null || b == null) return false;
    if (typeof a == 'number' || typeof b == 'number') return Math.abs(+a - +b) < 1e-9;
    return String(a) == String(b);
  }
  /* ctx: mọi thứ một lần vẽ cần */
  function ctx(eng, nh, today, priv) {
    var c = { eng: eng, nh: nh, today: today, priv: priv };
    c.xl = function (k) { var r = xlRow(eng, k); return r ? r.Value : null; };
    c.val = function (k) { var w = wOf(nh, k); return w && !w.del ? w.v : c.xl(k); };
    c.chg = function (k) { var w = wOf(nh, k); return !!(w && !w.del && !same(w.v, c.xl(k))); };
    c.has = function (k) { return !!xlRow(eng, k) || !!wOf(nh, k); };
    return c;
  }
  function opts(c, name) {
    var E = c.eng || {}, seen = {};
    var kind = { CMRank: 'CM', LoHRank: 'LoH', ClubRank: 'Club', TeamTrialsClass: 'Team Trials' }[name];
    if (!kind) return null;
    return (E.dmRank || []).concat(E.dmReward || []).filter(function (r) {
      if (r.Kind != kind || seen[r.Rank] || r.Rank == null) return false;
      return (seen[r.Rank] = 1);
    }).map(function (r) { return String(r.Rank); });
  }
  /* carat của một hạng: CM/LoH = tổng các ngày trả của bảng thưởng mới nhất; Club = mỗi tháng; Team Trials = mỗi tuần */
  function rankCarats(c, kind, rank) {
    var R = ((c.eng && c.eng.dmReward) || []).filter(function (r) { return r.Kind == kind && String(r.Rank) == String(rank); });
    if (!R.length) return null;
    var mx = Math.max.apply(null, R.map(function (r) { return +r['From Cup No'] || 0; }));
    return R.filter(function (r) { return (+r['From Cup No'] || 0) == mx; }).reduce(function (a, r) { return a + (+r.Carats || 0); }, 0);
  }

  /* ---------- dòng trạng thái dưới mỗi nhãn (Android: cho biết đang làm gì) ---------- */
  function sub(c, it, v) {
    var n = it.k.slice(2), V = function (k) { return c.val(k); }, NN = function (x) { return x == null || x === '' ? '—' : N(+x); };
    switch (n) {
      case 'RankMode':
        return v == 'Most frequent' ? X('Uses the rank you reached most often in your CM / LoH log', 'Dùng hạng bạn đạt nhiều nhất trong nhật ký CM / LoH') : X('Uses the CM and LoH ranks below', 'Dùng hạng CM và LoH bên dưới');
      case 'CMRank': case 'LoHRank':
        var cc = rankCarats(c, n == 'CMRank' ? 'CM' : 'LoH', v);
        return cc != null ? X('≈ ' + N(cc) + ' carats per event', '≈ ' + N(cc) + ' carat mỗi kỳ') : '';
      case 'ClubRank':
        var cl = rankCarats(c, 'Club', v);
        return cl != null ? X(N(cl) + ' carats per month', N(cl) + ' carat mỗi tháng') : '';
      case 'TeamTrialsClass':
        var tt = rankCarats(c, 'Team Trials', v);
        return tt != null ? X(N(tt) + ' carats per week', N(tt) + ' carat mỗi tuần') : '';
      case 'IncludeMisc':
        return v == 'Yes' ? X('+' + NN(V('C:MiscMonthly')) + ' carats on the 1st of each month', '+' + NN(V('C:MiscMonthly')) + ' carat ngày 1 hằng tháng') : X('Not counted', 'Không tính');
      case 'IncludeTrainingPass':
        return v == 'Yes' ? X('+' + NN(V('C:TrainingPassCarats')) + ' carats and ' + NN(V('C:TrainingPassTickets')) + ' + ' + NN(V('C:TrainingPassTickets')) + ' tickets on day ' + NN(V('C:TrainingPassDay')),
          '+' + NN(V('C:TrainingPassCarats')) + ' carat và ' + NN(V('C:TrainingPassTickets')) + ' + ' + NN(V('C:TrainingPassTickets')) + ' ticket vào ngày ' + NN(V('C:TrainingPassDay'))) : X('Not counted', 'Không tính');
      case 'ShopUmaTickets': case 'ShopSupportTickets':
        return X('Received on the 2nd of each month · max 9', 'Nhận ngày 2 hằng tháng · tối đa 9');
      case 'MonthlyAdjust':
        return +v ? X((+v > 0 ? 'Adds ' : 'Takes ') + N(Math.abs(+v)) + ' carats on the 1st to match reality', (+v > 0 ? 'Cộng ' : 'Trừ ') + N(Math.abs(+v)) + ' carat ngày 1 để khớp thực tế') : X('No correction', 'Không điều chỉnh');
      case 'UmaPity': case 'SupportPity':
        var pp = +V('C:PityPulls') || 200, cp = +V('C:CaratsPerPull') || 150;
        return +v ? X(N(v) + ' × ' + N(pp) + ' pulls ≈ ' + N(v * pp * cp) + ' carats per banner (before free pulls and tickets)', N(v) + ' × ' + N(pp) + ' lượt ≈ ' + N(v * pp * cp) + ' carat mỗi banner (trước khi trừ lượt free và ticket)') : X('Plans no pulls by default', 'Mặc định không pull');
      case 'PayDay':
        return v == 'Last day' ? X('Carats leave the balance on the banner\'s last day', 'Carat bị trừ vào ngày cuối banner') : X('Carats leave the balance on the banner\'s first day (safer)', 'Carat bị trừ ngay ngày đầu banner (an toàn hơn)');
      case 'UmaRate': case 'SupportRate':
        return v ? X('≈ 1 in ' + N(1 / +v) + ' pulls', '≈ 1 trên ' + N(1 / +v) + ' lượt') : '';
      case 'DiscountedPaidPulls':
        return v == 'Yes' ? X('One 50-carat pull a day on banners you plan, paid carats only', 'Mỗi ngày 1 lượt 50 carat ở banner định pull, chỉ trừ carat trả phí') : X('Off', 'Tắt');
      case 'FullPricePaidPulls':
        return v == 'Yes' ? X('Like the game: free carats first, paid carats cover the rest', 'Như game: trừ carat miễn phí trước, thiếu thì dùng carat trả phí') : X('Paid carats are never used for 150-carat pulls', 'Không bao giờ dùng carat trả phí cho lượt 150');
      case 'LedgerDays':
        return v ? X('≈ ' + Math.round(+v / 30.4) + ' months', '≈ ' + Math.round(+v / 30.4) + ' tháng') : '';
      case 'CycleStart':
        return v == null || v === '' ? X('Blank = counted from the anchor date', 'Trống = tính từ ngày mốc') : '';
    }
    return '';
  }

  /* ---------- điều khiển ---------- */
  function ctl(c, it, v, dis) {
    var a = ' data-st="v" data-k="' + esc(it.k) + '" data-ty="' + it.t + '"' + (dis ? ' disabled' : '');
    var lab = ' aria-label="' + esc(tx(it)) + '"';
    if (it.t == 'sw') {
      var on = v == 'Yes';
      return '<button type="button" role="switch" class="osw' + (on ? ' on' : '') + '" aria-checked="' + on + '"' + a + lab + '><i></i></button>';
    }
    if (it.t == 'seg') {
      return '<div class="oseg" role="radiogroup"' + lab + '>' + it.o.map(function (o) {
        var on = String(v) == o[0];
        return '<button type="button" role="radio" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '"' + a + ' data-v="' + esc(o[0]) + '">' + esc(X(o[1], o[2])) + '</button>';
      }).join('') + '</div>';
    }
    if (it.t == 'sel') {
      var L = opts(c, it.k.slice(2)) || [];
      if (v != null && v !== '' && L.indexOf(String(v)) < 0) L = L.concat([String(v)]);
      return '<select class="osel"' + a + lab + '>' + L.map(function (o) { return '<option' + (String(v) == o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    }
    if (it.t == 'date') {
      return '<input type="date" class="odate"' + a + lab + ' value="' + (v == null || v === '' ? '' : OE.util.toISO(Math.floor(+v))) + '">';
    }
    if (it.t == 'pct') {
      return fx('<input type="number" step="0.01" min="0" max="100" inputmode="decimal"' + a + lab + ' value="' + (v == null || v === '' ? '' : +(+v * 100).toFixed(4)) + '">', '%');
    }
    if (it.t == 'step') {
      return stepper('<input type="number" step="1" inputmode="numeric"' + (it.min != null ? ' min="' + it.min + '"' : '') + (it.max != null ? ' max="' + it.max + '"' : '') + a + lab + ' value="' + (v == null ? '' : esc(String(v))) + '">', dis);
    }
    return fx('<input type="number" step="1" inputmode="' + (it.neg ? 'text' : 'numeric') + '"' + (it.min != null ? ' min="' + it.min + '"' : '') + a + lab + ' value="' + (v == null ? '' : esc(String(v))) + '">', it.u ? X(it.u[0], it.u[1]) : '');
  }
  /* ô có đơn vị bên trong, và ô số có nút −/+ (dùng cho mọi ô nhập trong Log) */
  function fx(input, unit) {
    /* chừa chỗ cho đơn vị theo độ dài chữ, để số không đè lên đơn vị */
    return unit ? '<span class="ofx" style="--ofx-pad:' + Math.round(20 + String(unit).length * 6.8) + 'px">' + input + '<em>' + esc(unit) + '</em></span>' : '<span class="ofx">' + input + '</span>';
  }
  function stepper(input, dis) {
    var d = dis ? ' disabled' : '';
    return '<span class="ostep"><button type="button" data-fx="-1" tabindex="-1" aria-label="−"' + d + '>−</button>' + input + '<button type="button" data-fx="1" tabindex="-1" aria-label="+"' + d + '>+</button></span>';
  }
  function xlTxt(c, it, v) {
    if (v == null || v === '') return '—';
    if (it.t == 'date') return dmy(Math.floor(+v));
    if (it.t == 'pct') return +(+v * 100).toFixed(4) + '%';
    if (it.t == 'seg') {
      var o = it.o.filter(function (o) { return o[0] == String(v); })[0];
      return o ? X(o[1], o[2]) : String(v);
    }
    if (it.t == 'sw') return v == 'Yes' ? X('On', 'Bật') : X('Off', 'Tắt');
    return typeof v == 'number' ? N(v) : String(v);
  }
  function row(c, it) {
    var v = c.val(it.k), ch = c.chg(it.k), child = !!it.par;
    var dis = child && String(c.val(it.par)) != it.on;
    if (S.only && !ch) return '';
    var s = dis ? (it.par == 'S:RankMode' ? X('Not used while “My usual” is on', 'Không dùng khi chọn “Theo lịch sử”') : X('Turn on the setting above to use this', 'Bật mục phía trên để dùng')) : sub(c, it, v);
    return '<div class="ost' + (ch ? ' chg' : '') + (child ? ' kid' : '') + (dis ? ' dis' : '') + '" data-row="' + esc(it.k) + '">' +
      '<div class="ost-l"><b title="' + esc(it.k.slice(2)) + '">' + esc(tx(it)) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') +
      (ch ? '<small class="ost-x">' + X('Excel: ', 'Excel: ') + esc(xlTxt(c, it, c.xl(it.k))) + ' · <button type="button" class="olink" data-st="reset" data-k="' + esc(it.k) + '" title="' + X('Use the Excel value again', 'Dùng lại giá trị Excel') + '">↺ ' + X('reset', 'đặt lại') + '</button></small>' : '') +
      '</div><div class="ost-c">' + ctl(c, it, v, dis) + '</div></div>';
  }
  function gameRows(c, keys) {
    return keys.filter(function (g) { return c.has(g[0]) && (!S.only || c.chg(g[0])); }).map(function (g) {
      var it = { k: g[0], t: 'num', en: g[1], vi: g[2], min: 0 }, v = c.val(g[0]), ch = c.chg(g[0]);
      return '<label class="ogame' + (ch ? ' chg' : '') + '"><span title="' + esc(g[0].slice(2)) + '">' + esc(X(g[1], g[2])) + '</span>' + ctl(c, it, v) +
        (ch ? '<small class="ost-x">Excel ' + esc(xlTxt(c, it, c.xl(g[0]))) + ' · <button type="button" class="olink" data-st="reset" data-k="' + esc(g[0]) + '">↺</button></small>' : '') + '</label>';
    }).join('');
  }

  /* ---------- thanh tác động ---------- */
  function impact(c) {
    if (!c.eng || typeof OE == 'undefined') return null;
    var n0 = c.nh || {};
    var key = c.today + '|' + JSON.stringify([n0.cfg, n0.pull, n0.sodu, n0.sel, n0.pvp]);
    if (S.memo && S.memo.eng === c.eng && S.memo.key == key) return S.memo.r;
    var pick = function (log) {
      var T = OE.run(Object.assign({}, c.eng, { today: c.today, log: log, priv: c.priv || null })).tinhDay || [];
      var L = T.filter(function (r) { return r.Balance != null; });
      if (!L.length) return null;
      var e = L[L.length - 1], m = null;
      L.forEach(function (r) { if (r.Date >= c.today && (!m || r.Balance < m.Balance)) m = r; });
      return { end: e.Balance, endD: e.Date, min: m ? m.Balance : null, minD: m ? m.Date : null };
    };
    var r = null;
    try {
      var cur = pick(c.nh);
      var any = ((c.nh && c.nh.cfg) || []).some(function (x) { return !x.del; });
      r = { cur: cur, base: any ? pick(Object.assign({}, c.nh, { cfg: [] })) : cur };
    } catch (e) {
      console.warn('settings impact', e);
    }
    S.memo = { eng: c.eng, key: key, r: r };
    return r;
  }
  function dl(d) {
    if (!d) return '';
    return '<span class="odl ' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '−') + N(Math.abs(d)) + '</span>';
  }
  function bar(c, nChg) {
    var I = impact(c);
    if (!I || !I.cur) return '';
    var b = I.base || I.cur, cu = I.cur;
    if (S.pend && S.pend.end != null && cu.end != null) {
      S.last = { lab: S.pend.lab, d: cu.end - S.pend.end };
      S.pend = null;
    }
    var cell = function (lab, v, d, b0) {
      return '<div><small>' + lab + '</small><b>' + N(v) + '</b>' + (Math.round(v - b0) ? dl(Math.round(v - b0)) : '') + '</div>';
    };
    return '<div class="oimp" aria-live="polite">' +
      '<div class="oimp-g">' +
      cell(X('End of ledger · ', 'Cuối sổ · ') + dmy(cu.endD), cu.end, null, b.end) +
      (cu.min != null ? cell(X('Lowest from today · ', 'Thấp nhất từ hôm nay · ') + dmy(cu.minD), cu.min, null, b.min) : '') +
      '</div><p>' +
      (nChg
        ? X(nChg + (nChg > 1 ? ' settings differ' : ' setting differs') + ' from Excel. Differences above are against the Excel values.', nChg + ' mục khác Excel. Phần chênh ở trên là so với khi dùng đúng giá trị Excel.')
        : X('Every setting matches Excel.', 'Mọi mục đang giống Excel.')) +
      (S.last && S.last.d != null ? ' <span class="olast">' + X('Last change', 'Vừa đổi') + ' “' + esc(S.last.lab) + '”: ' + (Math.round(S.last.d) ? dl(Math.round(S.last.d)) : X('no effect on the end balance', 'không đổi số dư cuối sổ')) + '</span>' : '') +
      '</p></div>';
  }

  /* ---------- vẽ cả tab ---------- */
  function html(c) {
    if (!c.eng || !c.eng.nhSetting) return '<p class="mut">' + X('Load data first.', 'Hãy nạp dữ liệu trước.') + '</p>';
    var known = {};
    G.forEach(function (g) { g.items.forEach(function (it) { known[it.k] = 1; }); });
    GAME.forEach(function (g) { known[g[0]] = 1; });
    /* mục mới trong Excel mà danh mục này chưa biết: vẫn hiện ở Nâng cao */
    var extra = [];
    ['S:', 'C:'].forEach(function (p) {
      rows(c.eng, p).forEach(function (r) {
        var k = p + String(r.Name);
        if (r.Name && !known[k]) extra.push({ k: k, t: typeof r.Value == 'number' || r.Value == null ? 'num' : /\|/.test(String(r.Allowed || '')) ? 'seg' : 'num', en: String(r.Name), vi: String(r.Name),
          o: String(r.Allowed || '').split('|').map(function (x) { return [x.trim(), x.trim(), x.trim()]; }) });
      });
    });
    var all = [];
    G.forEach(function (g) { g.items.forEach(function (it) { if (c.has(it.k)) all.push(it.k); }); });
    GAME.concat(extra.map(function (e) { return [e.k]; })).forEach(function (g) { if (c.has(g[0])) all.push(g[0]); });
    var nChg = all.filter(c.chg).length;
    if (!nChg) S.only = false;
    var top = !nChg ? '' : '<div class="otool">' +
      (nChg ? '<button type="button" class="ochip' + (S.only ? ' on' : '') + '" data-st="only" aria-pressed="' + S.only + '">' + X('Changed only', 'Chỉ mục đã đổi') + ' <b>' + nChg + '</b></button>' : '') +
      (nChg ? '<button type="button" class="ochip warn' + (S.arm ? ' arm' : '') + '" data-st="resetall">' + (S.arm ? X('Reset all? Click again', 'Đặt lại hết? Bấm lần nữa') : X('Reset all to Excel', 'Đặt lại hết về Excel')) + '</button>' : '') +
      '</div>';
    var body = G.map(function (g) {
      var R = g.items.filter(function (it) { return c.has(it.k); }).map(function (it) { return row(c, it); }).join('');
      if (g.adv) {
        var gm = gameRows(c, GAME), ex = extra.map(function (it) { return row(c, it); }).join('');
        var open = S.adv || S.only;
        if (!R && !gm && !ex) return '';
        return '<details class="ogrp adv" data-st="adv"' + (open ? ' open' : '') + '><summary><span>' + esc(tx(g)) + '</span><small>' + X('Ledger length, 50-day gift, game values', 'Độ dài sổ, quà 50 ngày, giá trị của game') + '</small></summary>' +
          R + ex + (gm ? '<div class="ogh">' + X('Game values · change only when the game changes', 'Giá trị của game · chỉ sửa khi game đổi') + '</div><div class="ogames">' + gm + '</div>' : '') + '</details>';
      }
      return R ? '<div class="ogrp"><h4>' + esc(tx(g)) + '</h4>' + R + '</div>' : '';
    }).join('');
    if (S.only && !body.replace(/<[^>]+>/g, '').trim()) body = '<p class="mut">' + X('Nothing changed.', 'Chưa đổi mục nào.') + '</p>';
    return '<div class="oset">' + bar(c, nChg) + top + body +
      '<p class="ofoot">' + X('Saved in your Log (nhap.json) and used on PC and phone at once. Excel only reads it as a cross-check.', 'Lưu trong Log (nhap.json), dùng ngay trên PC và điện thoại. Excel chỉ đọc để đối chiếu.') + '</p></div>';
  }

  /* ---------- xử lý bấm / đổi ---------- */
  function find(k) {
    var r = null;
    G.forEach(function (g) { g.items.forEach(function (it) { if (it.k == k) r = it; }); });
    if (!r) GAME.forEach(function (g) { if (g[0] == k) r = { k: k, t: 'num', en: g[1], vi: g[2], min: 0 }; });
    return r;
  }
  function parse(el) {
    var k = el.dataset.k, ty = el.dataset.ty, it = find(k) || { k: k, t: ty };
    if (ty == 'sw') return { k: k, v: el.getAttribute('aria-checked') == 'true' ? 'No' : 'Yes' };
    if (ty == 'seg') return { k: k, v: el.dataset.v };
    var raw = String(el.value || '').trim();
    if (ty == 'sel') return { k: k, v: raw };
    if (ty == 'date') {
      if (!raw) return it.blank ? { k: k, v: null } : { k: k, err: 1 };
      return /^\d{4}-\d\d-\d\d$/.test(raw) ? { k: k, v: OE.util.fromISO(raw) } : { k: k, err: 1 };
    }
    raw = raw.replace(/,/g, '');
    if (raw === '' || !isFinite(+raw)) return { k: k, err: 1 };
    var v = +raw;
    if (ty == 'pct') {
      if (v < 0 || v > 100) return { k: k, err: 1 };
      return { k: k, v: +(v / 100).toPrecision(12) };
    }
    if ((it.min != null && v < it.min) || (it.max != null && v > it.max)) return { k: k, err: 1 };
    if (ty == 'step' && v % 1) return { k: k, err: 1 };
    return { k: k, v: v };
  }
  /* api = { c: ctx hiện tại, set(k, v), del(k), redraw() }. Trả true nếu đã xử lý. */
  function handle(e, api) {
    var a = e.target.closest('[data-st]');
    if (!a || !a.closest('.oset')) return false;
    var st = a.dataset.st;
    if (e.type == 'click') {
      if (st == 'adv') {
        if (e.target.closest('summary')) S.adv = !a.open;
        return true;
      }
      if (st == 'only') { S.only = !S.only; S.arm = false; api.redraw(); return true; }
      if (st == 'resetall') {
        if (!S.arm) { S.arm = true; api.redraw(); return true; }
        S.arm = false;
        S.pend = mark(api.c, X('Reset all', 'Đặt lại hết'));
        var ks = ((api.c.nh && api.c.nh.cfg) || []).filter(function (x) { return !x.del; }).map(function (x) { return x.k; });
        if (api.delAll) api.delAll(ks);
        else ks.forEach(function (k) { api.del(k); });
        S.only = false;
        api.redraw();
        return true;
      }
      if (st == 'reset') {
        S.pend = mark(api.c, lab(a.dataset.k));
        api.del(a.dataset.k);
        api.redraw();
        return true;
      }
      if (st == 'v' && (a.dataset.ty == 'sw' || a.dataset.ty == 'seg')) {
        if (a.disabled) return true;
        var p = parse(a);
        if (a.dataset.ty == 'seg' && same(p.v, api.c.val(p.k))) return true;
        commit(api, p);
        return true;
      }
      return st == 'v';
    }
    if (e.type == 'change' && st == 'v') {
      var q = parse(a);
      if (q.err) {
        a.classList.add('bad');
        a.setAttribute('aria-invalid', 'true');
        var it = find(q.k) || {};
        a.title = it.min != null && it.max != null ? X('Between ' + it.min + ' and ' + it.max, 'Từ ' + it.min + ' đến ' + it.max) : X('Enter a number', 'Hãy nhập số');
        return true;
      }
      a.classList.remove('bad');
      a.removeAttribute('aria-invalid');
      if (same(q.v, api.c.val(q.k))) return true;
      commit(api, q);
      return true;
    }
    return false;
  }
  function lab(k) {
    var it = find(k);
    return it ? tx(it) : k.slice(2);
  }
  function mark(c, l) {
    var I = impact(c);
    return { lab: l, end: I && I.cur ? I.cur.end : null };
  }
  function commit(api, p) {
    S.arm = false;
    S.pend = mark(api.c, lab(p.k));
    /* bằng đúng giá trị Excel thì xoá mục Log luôn (khỏi để rác trong nhap.json) */
    if (same(p.v, api.c.xl(p.k))) api.del(p.k);
    else api.set(p.k, p.v);
    api.redraw();
  }

  /* ---------- nút −/+ cho mọi ô số có .ostep (Log PC + điện thoại) ---------- */
  if (typeof document != 'undefined' && !window.__ofxOn) {
    window.__ofxOn = 1;
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fx]');
      if (!b || b.disabled) return;
      var w = b.closest('.ostep'), i = w && w.querySelector('input');
      if (!i || i.disabled) return;
      e.preventDefault();
      var st = +i.step || 1, v = i.value === '' ? (i.placeholder !== '' && isFinite(+String(i.placeholder).replace(/,/g, '')) ? +String(i.placeholder).replace(/,/g, '') : 0) : +i.value;
      v = (isFinite(v) ? v : 0) + st * +b.dataset.fx;
      if (i.min !== '' && v < +i.min) v = +i.min;
      if (i.max !== '' && v > +i.max) v = +i.max;
      i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  /* ---------- CSS dùng chung (chèn một lần) ---------- */
  var CSS = [
    /* ô nhập chung trong Log */
    '#nh input:not([type=checkbox]):not([type=radio]),#nh select,#nh textarea{transition:border-color .15s,box-shadow .15s,background-color .15s}',
    '#nh input:not([type=checkbox]):not([type=radio]),#nh select{min-height:38px}',
    '#nh input:hover:not(:focus):not(:disabled),#nh select:hover:not(:focus):not(:disabled),#nh textarea:hover:not(:focus){border-color:#3a4250}',
    '#nh input:focus,#nh select:focus,#nh textarea:focus{outline:none;border-color:var(--pink);box-shadow:0 0 0 3px rgba(255,106,169,.18)}',
    '#nh input::placeholder,#nh textarea::placeholder{color:var(--t3);opacity:.75}',
    '#nh input.bad,#nh [aria-invalid=true]{border-color:var(--red)!important;box-shadow:0 0 0 3px rgba(255,93,93,.16)!important}',
    '#nh input:disabled,#nh select:disabled{opacity:.45;cursor:not-allowed}',
    '#nh input[type=number]{-moz-appearance:textfield;appearance:textfield}',
    '#nh input[type=number]::-webkit-inner-spin-button,#nh input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}',
    '#nh select{-webkit-appearance:none;appearance:none;padding-right:30px!important;cursor:pointer;background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'8\' viewBox=\'0 0 12 8\'%3E%3Cpath d=\'M1 1.5l5 5 5-5\' fill=\'none\' stroke=\'%23a4acb9\' stroke-width=\'1.6\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;background-size:11px 7px}',
    '#nh input[type=date]::-webkit-calendar-picker-indicator{opacity:.65;cursor:pointer;filter:invert(.8)}',
    '#nh label>span:first-child{font-weight:600;letter-spacing:.01em}',
    '#nh input[list]::-webkit-calendar-picker-indicator{display:none!important}',
    '#nh .seg button{white-space:nowrap}',
    '#nh .nhpvp input:not([type=checkbox]),#nh .nhnote,#nh input[name=g],#nh input[name=title]{font-size:13.5px}',
    '#nh .opt{font-weight:400;color:var(--t3);opacity:.85}',
    /* ô có đơn vị bên trong */
    '.ofx{position:relative;display:block}.ofx em{position:absolute;right:11px;top:50%;transform:translateY(-50%);font-style:normal;font-size:12px;color:var(--t3);pointer-events:none;white-space:nowrap}',
    '.ofx:has(em) input{padding-right:var(--ofx-pad,64px)!important}',
    '#nh .ofx input{text-align:right}',
    /* ô số có −/+ */
    '.ostep{display:flex;align-items:stretch;min-width:0}',
    '.ostep input{text-align:center!important;border-radius:0!important;min-width:0;padding-left:4px!important;padding-right:4px!important}',
    '.ostep button{flex:none;width:34px;border:1px solid var(--ln);background:var(--c2);color:var(--t2);font:600 16px/1 system-ui,sans-serif;cursor:pointer;padding:0}',
    '.ostep button:first-child{border-radius:9px 0 0 9px;border-right:0}.ostep button:last-child{border-radius:0 9px 9px 0;border-left:0}',
    '.ostep button:hover:not(:disabled){color:var(--tx);background:#252b36}.ostep button:active:not(:disabled){background:rgba(255,106,169,.18)}.ostep button:disabled{opacity:.4;cursor:not-allowed}',
    '.ostep:focus-within button{border-color:var(--pink)}',
    /* gợi ý dưới ô (dự báo, lỗi) */
    '.ohint{display:block;min-height:16px;margin:4px 2px 0;font-size:12px;color:var(--t3);font-variant-numeric:tabular-nums}.ohint.ok{color:var(--grn)}.ohint.w{color:var(--gold,var(--amb,#e8b84a))}',
    /* công tắc (cả ô Nổi bật của Cột mốc) */
    '.osw{position:relative;flex:none;width:44px;height:26px;border-radius:999px;border:1px solid var(--ln);background:var(--bg);cursor:pointer;padding:0;transition:background .15s,border-color .15s}',
    '.osw i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:var(--t3);transition:transform .15s,background .15s}',
    '.osw.on{background:linear-gradient(180deg,#ff86ba,#f0609e);border-color:#d24985}.osw.on i{transform:translateX(18px);background:#fff}',
    '.osw:focus-visible,.oseg button:focus-visible,.ochip:focus-visible{outline:2px solid var(--pink);outline-offset:2px}',
    '.osw:disabled{opacity:.4;cursor:not-allowed}',
    '#nh .nhck input[type=checkbox]{-webkit-appearance:none;appearance:none;position:relative;width:40px!important;height:24px;border-radius:999px;border:1px solid var(--ln);background:var(--bg);cursor:pointer;margin:0;transition:background .15s}',
    '#nh .nhck input[type=checkbox]::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--t3);transition:transform .15s,background .15s}',
    '#nh .nhck input[type=checkbox]:checked{background:linear-gradient(180deg,#ff86ba,#f0609e);border-color:#d24985}#nh .nhck input[type=checkbox]:checked::after{transform:translateX(16px);background:#fff}',
    /* nút phân đoạn */
    '.oseg{display:inline-flex;padding:3px;gap:3px;border:1px solid var(--ln);border-radius:10px;background:var(--bg)}',
    '.oseg button{border:0;border-radius:7px;background:none;color:var(--t2);padding:6px 11px;font:600 12.5px "Segoe UI",system-ui,sans-serif;white-space:nowrap;cursor:pointer}',
    '.oseg button.on{background:var(--c2);color:var(--tx);box-shadow:inset 0 0 0 1px rgba(255,106,169,.55)}.oseg button:disabled{opacity:.45;cursor:not-allowed}',
    /* tab Settings */
    '.oset{padding-bottom:6px}',
    '.oimp{position:sticky;top:var(--oimp-top,106px);z-index:1;margin:2px 0 12px;padding:10px 12px;border-radius:12px;background:linear-gradient(180deg,#1f1720,#1a1a22);border:1px solid rgba(255,106,169,.35);box-shadow:0 6px 18px rgba(0,0,0,.35)}',
    '.oimp-g{display:grid;grid-template-columns:1fr 1fr;gap:10px}.oimp-g>div{min-width:0}',
    '.oimp-g small{display:block;font-size:12px;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.oimp-g b{font:700 19px Outfit,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;margin-right:6px}',
    '.oimp p{margin:6px 0 0;font-size:12px;color:var(--t2);line-height:1.45}',
    '.odl{display:inline-block;font:700 12px "Segoe UI",system-ui,sans-serif;padding:1px 7px;border-radius:999px;vertical-align:2px;font-variant-numeric:tabular-nums}',
    '.odl.up{color:var(--grn);background:rgba(63,209,122,.12)}.odl.dn{color:var(--red);background:rgba(255,93,93,.12)}',
    '.olast{white-space:nowrap}',
    '.otool{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}',
    '.ochip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--ln);background:var(--c2);color:var(--t2);border-radius:999px;padding:5px 11px;font:600 12px "Segoe UI",system-ui,sans-serif;cursor:pointer}',
    '.ochip b{color:var(--pink)}.ochip.on{border-color:var(--pink);color:var(--tx)}.ochip:disabled{opacity:.5;cursor:default}',
    '.ochip.warn{margin-left:auto}.ochip.warn:hover,.ochip.warn.arm{color:var(--red);border-color:var(--red)}',
    '.ogrp{margin:10px 0 0;padding:4px 12px;border:1px solid var(--ln);border-radius:12px;background:var(--c2)}',
    '.ogrp h4{margin:8px 0 2px;font:700 13px Outfit,"Segoe UI",sans-serif;letter-spacing:.02em;color:var(--tx)}',
    '.ogrp.adv{padding:0 12px}.ogrp summary{display:flex;align-items:baseline;gap:8px;padding:10px 0;cursor:pointer;list-style:none;font:700 13px Outfit,"Segoe UI",sans-serif}',
    '.ogrp summary::-webkit-details-marker{display:none}.ogrp summary::before{content:"▸";color:var(--t3);transition:transform .15s}.ogrp[open] summary::before{transform:rotate(90deg)}',
    '.ogrp summary small{font:500 12px "Segoe UI",system-ui,sans-serif;color:var(--t3)}',
    '.ost{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:center;padding:10px 0;border-top:1px solid var(--ln)}',
    '.ogrp h4+.ost,.ogrp summary+.ost{border-top:0}',
    '.ost.kid{padding-left:14px}.ost.kid::before{content:"";position:absolute;left:3px;top:0;bottom:50%;width:7px;border-left:1px solid var(--ln);border-bottom:1px solid var(--ln);border-bottom-left-radius:5px}',
    '.ost.chg::after{content:"";position:absolute;left:-12px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:var(--pink)}',
    '.ost-l{min-width:0}.ost-l b{display:block;font-size:13.5px;font-weight:600}',
    '.ost-l small{display:block;margin-top:2px;font-size:12px;color:var(--t3);line-height:1.4}',
    '.ost.dis .ost-l b{color:var(--t3)}',
    '.ost-x{color:var(--t2)!important}.olink{border:0;background:none;padding:0;color:var(--pink);font:inherit;cursor:pointer}.olink:hover{text-decoration:underline}',
    '.ost-c{display:flex;justify-content:flex-end;min-width:0}',
    '.ost-c .osel{width:min(190px,46vw)!important}.ost-c .ofx{width:150px}.ost-c .odate{width:160px!important}.ost-c .ostep{width:124px}',
    '.ogh{margin:6px 0 6px;padding-top:10px;border-top:1px solid var(--ln);font-size:12px;color:var(--t3)}',
    '.ogames{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;padding-bottom:12px}',
    '.ogame{position:relative;display:block}.ogame>span{display:block;font-size:12px!important;color:var(--t3)!important;font-weight:500!important;margin:0 0 3px 2px}',
    '.ogame.chg>span{color:var(--pink)!important}.ogame .ost-x{display:block;margin:3px 2px 0;font-size:12px}',
    '.ofoot{margin:12px 2px 0;font-size:12px;color:var(--t3);line-height:1.45}',
    '@media (max-width:560px){.ost:not(:has(.osw)):not(:has(.ostep)){grid-template-columns:minmax(0,1fr)}.ost:not(:has(.osw)):not(:has(.ostep)) .ost-c{justify-content:flex-start}.ost-c .osel,.ost-c .ofx,.ost-c .odate{width:100%!important}}',
    /* hàng banner có ô Đã dùng / Trả phí / Pity: cho xuống dòng thay vì ép nút Pull/Bỏ qua */
    '#nh .nhb:has(.act) .nhc{flex-wrap:wrap;gap:8px}#nh .nhb:has(.act) .nhc .seg{flex:0 0 100%;margin:0}#nh .nhb:has(.act) .nhc .seg button{flex:1}',
    '#nh .nhb:has(.act) .nhc .act{flex:1 1 0;width:auto;min-width:0}#nh .nhb:has(.act) .nhc .act.w{flex:1.3 1 0}#nh .act input{width:100%}',
    /* điện thoại / màn cảm ứng: ô cao 44px, chữ 16px (iOS không tự phóng to) */
    '@media (pointer:coarse){#nh input:not([type=checkbox]):not([type=radio]),#nh select{min-height:44px;font-size:16px!important}.ostep button{width:42px}.ost-c .ostep{width:140px}.osw{width:50px;height:30px}.osw i{width:22px;height:22px}.osw.on i{transform:translateX(20px)}.oseg button{padding:9px 13px;font-size:14px}}',
  ].join('\n');
  function css() {
    if (typeof document == 'undefined' || document.getElementById('oishi-fx')) return;
    var s = document.createElement('style');
    s.id = 'oishi-fx';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  if (typeof document != 'undefined') {
    if (document.head) css();
    else document.addEventListener('DOMContentLoaded', css);
  }

  /* đo chiều cao đầu khung Log + thanh tab để thanh tác động dính đúng chỗ (font PC / điện thoại khác nhau) */
  function stick(root) {
    if (!root) return;
    var h = root.querySelector('.nhh'), t = root.querySelector('.nhtabs');
    if (!h || !t) return;
    var hh = h.offsetHeight;
    t.style.top = hh - 1 + 'px';
    root.style.setProperty('--oimp-top', hh - 1 + t.offsetHeight + 8 + 'px');
  }
  var api = { stick: stick, G: G, GAME: GAME, S: S, ctx: ctx, html: html, handle: handle, impact: impact, fx: fx, stepper: stepper, css: css, parse: parse };
  if (typeof window != 'undefined') window.OST = api;
  return api;
})();
/* Phần chạy trên điện thoại (sẽ chép vào cuối oishi_core.js) */
window.oishiPhoneCalc = function (pub, nh) {
  if (!pub || !pub.eng || typeof OE == 'undefined') return null;
  window.NH = nh || { v: 1, sodu: [], pull: [], sel: [], pvp: [], team: [] };
  TODAY = calcToday();
  var eng = OE.unpack(pub.eng);
  D = Object.assign(v3Compute(eng), { eng: eng });
  M = build(D);
  var s = phoneSummary();
  /* giữ phần chỉ PC có: Log (danh sách nhập), phân tích replay, huy hiệu CM, giờ cập nhật */
  s.generated = pub.generated;
  s.excel_saved = pub.excel_saved;
  s.log = pub.log;
  s.eng = null;
  if (pub.cmt) s.cmt = pub.cmt;
  s.x = Object.assign({}, s.x || {}, { an: pub.x ? pub.x.an : null });
  s.calc = 'phone';
  return s;
};
/* v4.1: tab Settings trên điện thoại = cùng bộ 16_settings.js với PC (đầu vào lấy từ summary.json → eng) */
var PH_ENG = null,
  PH_SRC = null;
function phEng() {
  var p = window.__PUB;
  if (!p || !p.eng || typeof OE == 'undefined') return null;
  if (PH_SRC !== p.eng) {
    PH_ENG = OE.unpack(p.eng);
    PH_SRC = p.eng;
  }
  return PH_ENG;
}
window.oishiSet = {
  ready: function () {
    return !!phEng();
  },
  html: function (nh) {
    return OST.html(OST.ctx(phEng(), nh, calcToday(), null));
  },
  val: function (k, nh) {
    return OST.ctx(phEng(), nh, calcToday(), null).val(k);
  },
  /* fn = { set(k, v), del(k), delAll(ks), redraw() } */
  handle: function (e, nh, fn) {
    return OST.handle(e, Object.assign({ c: OST.ctx(phEng(), nh, calcToday(), null) }, fn));
  },
  fx: OST.fx,
  stepper: OST.stepper,
};
})();
