/* ======================================================================
   v4.1 — Settings dễ nhìn + ô nhập chỉn chu. DÙNG CHUNG cho PC (tab Settings trong Log)
   và trang điện thoại (được gộp vào oishi_core.js).
   - 5 nhóm: Thứ hạng & thưởng, Thu nhập hằng tháng, Pull & pity, Carat trả phí, Nâng cao (gập sẵn).
   - Nhãn bằng lời thường; tên kỹ thuật (CMRank…) chỉ hiện khi rê chuột.
   - Điều khiển theo kiểu giá trị: công tắc, nút phân đoạn, ô số có nút −/+, % cho tỉ lệ.
   - Mục khác giá trị mặc định (bản nền): vạch hồng + "Mặc định x · ↺". Nút "Chỉ mục đã đổi", "Đặt lại tất cả".
   - Thanh tác động: số dư cuối sổ và thấp nhất từ hôm nay, so với khi dùng giá trị mặc định.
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
        return +v ? X((+v > 0 ? 'Adds ' : 'Takes ') + N(Math.abs(+v)) + ' carats on the 1st', (+v > 0 ? 'Cộng ' : 'Trừ ') + N(Math.abs(+v)) + ' carat ngày 1') : X('No correction', 'Không điều chỉnh');
      case 'UmaPity': case 'SupportPity':
        var pp = +V('C:PityPulls') || 200, cp = +V('C:CaratsPerPull') || 150;
        return +v ? X(N(v) + ' × ' + N(pp) + ' pulls ≈ ' + N(v * pp * cp) + ' carats per banner', N(v) + ' × ' + N(pp) + ' lượt ≈ ' + N(v * pp * cp) + ' carat mỗi banner') : X('Plans no pulls by default', 'Mặc định không pull');
      case 'PayDay':
        return v == 'Last day' ? X('Carats leave the balance on the banner\'s last day', 'Carat bị trừ vào ngày cuối banner') : X('Carats leave the balance on the banner\'s first day', 'Carat bị trừ ngay ngày đầu banner');
      case 'UmaRate': case 'SupportRate':
        return v ? X('≈ 1 in ' + N(1 / +v) + ' pulls', '≈ 1 trên ' + N(1 / +v) + ' lượt') : '';
      case 'DiscountedPaidPulls':
        return v == 'Yes' ? X('One 50-carat pull a day on banners you plan, paid carats only', 'Mỗi ngày 1 lượt 50 carat ở banner định pull, chỉ trừ carat trả phí') : X('Off', 'Tắt');
      case 'FullPricePaidPulls':
        return v == 'Yes' ? X('Like the game: free carats first, paid carats cover the rest', 'Như game: trừ carat miễn phí trước, thiếu thì dùng carat trả phí') : X('Paid carats are never used for 150-carat pulls', 'Không bao giờ dùng carat trả phí cho lượt 150');
      case 'LedgerDays':
        return v ? X('≈ ' + Math.round(+v / 30.4) + ' months', '≈ ' + Math.round(+v / 30.4) + ' tháng') : '';
      case 'CycleStart':
        return v == null || v === '' ? X('From the anchor date', 'Từ ngày mốc') : '';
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
      (ch ? '<small class="ost-x">' + X('Default ', 'Mặc định ') + esc(xlTxt(c, it, c.xl(it.k))) + ' · <button type="button" class="olink" data-st="reset" data-k="' + esc(it.k) + '">↺ ' + X('reset', 'đặt lại') + '</button></small>' : '') +
      '</div><div class="ost-c">' + ctl(c, it, v, dis) + '</div></div>';
  }
  function gameRows(c, keys) {
    return keys.filter(function (g) { return c.has(g[0]) && (!S.only || c.chg(g[0])); }).map(function (g) {
      var it = { k: g[0], t: 'num', en: g[1], vi: g[2], min: 0 }, v = c.val(g[0]), ch = c.chg(g[0]);
      return '<label class="ogame' + (ch ? ' chg' : '') + '"><span title="' + esc(g[0].slice(2)) + '">' + esc(X(g[1], g[2])) + '</span>' + ctl(c, it, v) +
        (ch ? '<small class="ost-x">' + X('Default ', 'Mặc định ') + esc(xlTxt(c, it, c.xl(g[0]))) + ' · <button type="button" class="olink" data-st="reset" data-k="' + esc(g[0]) + '">↺</button></small>' : '') + '</label>';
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
      (nChg ? X(nChg + ' changed', nChg + ' mục đã đổi') : X('All defaults', 'Đang dùng mặc định')) +
      (S.last && S.last.d != null ? ' <span class="olast">' + X('Last change', 'Vừa đổi') + ' “' + esc(S.last.lab) + '”: ' + (Math.round(S.last.d) ? dl(Math.round(S.last.d)) : X('no effect on the end balance', 'không đổi số dư cuối sổ')) + '</span>' : '') +
      '</p></div>';
  }

  /* ---------- vẽ cả tab ---------- */
  function html(c) {
    if (!c.eng || !c.eng.nhSetting) return '<p class="mut">' + X('Load data first.', 'Hãy nạp dữ liệu trước.') + '</p>';
    var known = {};
    G.forEach(function (g) { g.items.forEach(function (it) { known[it.k] = 1; }); });
    GAME.forEach(function (g) { known[g[0]] = 1; });
    /* mục có trong bản nền mà danh mục này chưa biết: vẫn hiện ở Nâng cao */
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
      (nChg ? '<button type="button" class="ochip warn' + (S.arm ? ' arm' : '') + '" data-st="resetall">' + (S.arm ? X('Reset all? Click again', 'Đặt lại hết? Bấm lần nữa') : X('Reset all', 'Đặt lại hết')) + '</button>' : '') +
      '</div>';
    var body = G.map(function (g) {
      var R = g.items.filter(function (it) { return c.has(it.k); }).map(function (it) { return row(c, it); }).join('');
      if (g.adv) {
        var gm = gameRows(c, GAME), ex = extra.map(function (it) { return row(c, it); }).join('');
        var open = S.adv || S.only;
        if (!R && !gm && !ex) return '';
        return '<details class="ogrp adv" data-st="adv"' + (open ? ' open' : '') + '><summary><span>' + esc(tx(g)) + '</span></summary>' +
          R + ex + (gm ? '<div class="ogh">' + X('Game values', 'Giá trị của game') + '</div><div class="ogames">' + gm + '</div>' : '') + '</details>';
      }
      return R ? '<div class="ogrp"><h4>' + esc(tx(g)) + '</h4>' + R + '</div>' : '';
    }).join('');
    if (S.only && !body.replace(/<[^>]+>/g, '').trim()) body = '<p class="mut">' + X('Nothing changed.', 'Chưa đổi mục nào.') + '</p>';
    return '<div class="oset">' + bar(c, nChg) + top + body + '</div>';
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
    /* bằng đúng giá trị mặc định thì xoá mục Log luôn (khỏi để rác trong nhap.json) */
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
