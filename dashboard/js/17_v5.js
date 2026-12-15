/* Oishi 5.0: giao diện ColorOS. Dựng lại Home (ngày, thẻ carat, pull kế tiếp), thẻ Pull plan trên Plan,
   thanh điều hướng có icon, nút Log nổi (PC), Now Bar + dock (điện thoại). Chạy sau 11_app.js, chỉ đổi phần hiển thị. */
'use strict';

/* ---------- Âm lịch (thuật toán Hồ Ngọc Đức, múi giờ +7) ---------- */
var LUNAR = (function () {
  var PI = Math.PI, TZ = 7;
  function jd(d, m, y) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    var j = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
    if (j < 2299161) j = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083;
    return j;
  }
  function newMoon(k) {
    var T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180;
    var Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    var M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    var Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    var F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    var C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr) - 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr)) - 0.0074 * Math.sin(dr * (M - Mpr));
    C1 = C1 + 0.0004 * Math.sin(dr * (2 * F + M)) - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    var dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
    return Math.floor(Jd1 + C1 - dt + 0.5 + TZ / 24);
  }
  function sunLong(j) {
    var T = (j - 2451545.5 - TZ / 24) / 36525, T2 = T * T, dr = PI / 180;
    var M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    var L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    var DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
    var L = (L0 + DL) * dr;
    L = L - PI * 2 * Math.floor(L / (PI * 2));
    return Math.floor((L / PI) * 6);
  }
  function m11(y) {
    var off = jd(31, 12, y) - 2415021, k = Math.floor(off / 29.530588853), nm = newMoon(k);
    if (sunLong(nm) >= 9) nm = newMoon(k - 1);
    return nm;
  }
  function leapOff(a11) {
    var k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5), last = 0, i = 1, arc = sunLong(newMoon(k + i));
    do { last = arc; i++; arc = sunLong(newMoon(k + i)); } while (arc != last && i < 14);
    return i - 1;
  }
  return function (d, m, y) {
    var dn = jd(d, m, y), k = Math.floor((dn - 2415021.076998695) / 29.530588853);
    var ms = newMoon(k + 1);
    if (ms > dn) ms = newMoon(k);
    var a11 = m11(y), b11 = a11, ly;
    if (a11 >= ms) { ly = y; a11 = m11(y - 1); } else { ly = y + 1; b11 = m11(y + 1); }
    var ld = dn - ms + 1, diff = Math.floor((ms - a11) / 29), lm = diff + 11;
    if (b11 - a11 > 365) { var lo = leapOff(a11); if (diff >= lo) lm = diff + 10; }
    if (lm > 12) lm -= 12;
    if (lm >= 11 && diff < 4) ly -= 1;
    var CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'],
      CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];
    return { d: ld, m: lm, y: ly, nam: CAN[ly % 10] + ' ' + CHI[ly % 12] };
  };
})();

var V5 = { ic: {
  home: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  banners: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z"/>',
  cm: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',
  plan: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 19h16M5 15l4-5 4 3 6-7"/>',
  collection: '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></g>',
  journey: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM19 19v2H6"/>',
  log: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"/>',
  pen: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  more: '<g fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
} };
function v5svg(k) {
  return '<svg class="v5i" viewBox="0 0 24 24" aria-hidden="true">' + V5.ic[k] + '</svg>';
}
var V5_RENDER = 'https://media.gametora.com/umamusume/characters/render/trainee/idle/';

/* ---------- khung: nav có icon, nút Log nổi, Now Bar + dock ---------- */
function v5Shell() {
  if (document.body.classList.contains('v5')) return;
  document.body.classList.add('v5');
  var wall = document.createElement('div');
  wall.className = 'v5wall';
  document.body.insertBefore(wall, document.body.firstChild);
  [].forEach.call(document.querySelectorAll('#pnav a'), function (a) {
    var k = (a.getAttribute('href') || '').replace('#/', '');
    if (V5.ic[k] && !a.querySelector('.v5i')) a.insertAdjacentHTML('afterbegin', v5svg(k));
  });
  var th = document.createElement('div');
  th.className = 'v5thumb';
  th.innerHTML =
    '<a class="v5now le" id="v5Now" href="#/cm/cm"></a>' +
    '<nav class="v5dock le" id="v5Dock">' +
    ['home', 'banners'].map(function (k) { return '<a href="#/' + k + '" data-p="' + k + '">' + v5svg(k) + '<span>' + v5Lbl(k) + '</span></a>'; }).join('') +
    ['plan'].map(function (k) { return '<a href="#/' + k + '" data-p="' + k + '">' + v5svg(k) + '<span>' + v5Lbl(k) + '</span></a>'; }).join('') +
    '<button class="v5more" data-p="more">' + v5svg('more') + '<span>' + X('More', 'Thêm') + '</span></button>' +
    '</nav>' +
    '<div class="v5sheet le" id="v5Sheet" hidden>' +
    ['cm', 'collection', 'journey'].map(function (k) { return '<a href="#/' + k + '" data-p="' + k + '">' + v5svg(k) + '<span>' + v5Lbl(k) + '</span></a>'; }).join('') +
    '<button class="v5full" type="button">' + v5svg('log') + '<span>' + X('Log & settings', 'Nhật ký & cài đặt') + '</span></button>' +
    '</div>';
  document.body.appendChild(th);
  th.querySelector('.v5full').onclick = function () { $('v5Sheet').hidden = true; v51Full(); };
  th.querySelector('.v5more').onclick = function (e) { e.stopPropagation(); $('v5Sheet').hidden = !$('v5Sheet').hidden; };
  document.addEventListener('click', function (e) { if (!e.target.closest('#v5Sheet')) $('v5Sheet').hidden = true; });
  /* cụm công cụ góc phải: dữ liệu · tải lại · ngôn ngữ · điện thoại trong 1 khối kính */
  var tools = document.createElement('div');
  tools.className = 'v5tools';
  var hd = document.querySelector('header');
  ['fileChip', 'btnReload', 'btnLang', 'btnPhone'].forEach(function (id) { var e = $(id); if (e) tools.appendChild(e); });
  var full = document.createElement('button');
  full.className = 'btn v5gear';
  full.id = 'v5Full';
  full.title = X('Log & settings', 'Nhật ký & cài đặt');
  full.innerHTML = v5svg('log');
  full.onclick = function () { v51Full(); };
  tools.insertBefore(full, $('btnLang') || null);
  hd.appendChild(tools);
  var rl = $('btnReload');
  if (rl) {
    rl.title = X('Reload data', 'Tải lại dữ liệu');
    rl.innerHTML = '<svg class="v5i" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>';
  }
  window.addEventListener('hashchange', v5Active);
  v5Active();
}
function v5Lbl(k) {
  return { home: 'Home', banners: 'Banners', cm: 'CM', plan: X('Plan', 'Kế hoạch'), collection: X('Collection', 'Sưu tập'), journey: X('Journey', 'Hành trình') }[k];
}
function v5Active() {
  var pg = (location.hash.replace('#/', '').split('/')[0]) || 'home';
  [].forEach.call(document.querySelectorAll('#v5Dock [data-p]'), function (a) {
    var on = a.getAttribute('data-p') == pg || (a.getAttribute('data-p') == 'more' && /^(cm|collection|journey)$/.test(pg));
    a.classList.toggle('on', on);
  });
}

/* Now Bar: bước CM kế tiếp (đếm ngược) */
function v5Now() {
  var el = $('v5Now');
  if (!el) return;
  var nc = M.nextCM, sc = typeof cmSched == 'function' ? cmSched(nc) : null, now = nowVN(), st = null;
  if (sc) {
    var LB = [X('registration', 'mở đăng ký'), 'Round 1', 'Round 2', X('finals reg. closes', 'đóng ĐK Finals'), 'Finals'];
    sc.forEach(function (x, i) { if (!st && x[1] > now) st = [LB[i], x[1]]; });
  }
  if (!st) { el.hidden = true; return; }
  var d = st[1] - now, dd_ = Math.floor(d), h = Math.floor((d - dd_) * 24), mi = Math.floor(((d - dd_) * 24 - h) * 60);
  el.hidden = false;
  el.innerHTML = '<i class="dotp"></i><span>CM' + esc(String(nc['CM'])) + ' · ' + st[0] + '</span><b>' +
    (dd_ ? dd_ + X('d ', ' ngày ') : '') + ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2) + '</b>';
}

/* ---------- Home ---------- */
function v5Date() {
  var box = $('v5Date');
  if (!box) {
    box = document.createElement('div');
    box.id = 'v5Date';
    box.className = 'v5dh';
    var hp = document.querySelector('.page[data-page="home"]');
    hp.insertBefore(box, hp.firstChild);
  }
  var x = dd(TODAY), d = x.getUTCDate(), m = x.getUTCMonth() + 1, y = x.getUTCFullYear();
  var WD = LANG == 'vi' ? ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var lu = LUNAR(d, m, y);
  var cur = M.B.filter(function (b) { return b.s <= TODAY && b.e >= TODAY && b.dot; })[0];
  var chips = '';
  if (cur) chips += '<a class="v5dc" href="#/banners/bn-' + cur.s + '"><i class="spk5"></i>' + esc(String(cur.dot).replace(/[,\s]*part\s*\d+/i, '')) + '</a>';
  box.innerHTML =
    '<div class="dnum">' + d + '</div>' +
    '<div class="dtx"><span class="wd">' + WD[x.getUTCDay()] + '</span><span class="md">' +
    (LANG == 'vi' ? 'Tháng ' + m + ', ' + y : MN[m - 1] + ' ' + y) + '</span><span class="lu">' +
    X('Lunar ', 'Âm lịch ') + lu.d + '/' + lu.m + ' · ' + lu.nam + '</span></div>' +
    '<div class="v5chips">' + chips + '</div>';
}
function v5Hero() {
  var tr = D.tblSoCarat.filter(function (r) { return num(r['Ngày']) == M.today.d; })[0] || {};
  var tix = num(tr['Ticket Uma còn']) + num(tr['Ticket Support còn']);
  var low = M.low;
  $('hero').className = 'hero v5hero le';
  $('hero').innerHTML =
    '<div class="lab">' + X('Carats today', 'Carat hôm nay') + '</div>' +
    '<div class="v big">' + N(M.today.bal) + '</div>' +
    '<img class="ag uma" src="' + V5_RENDER + '101901.png" alt="" onerror="this.remove()">' +
    '<div class="stats">' +
    '<a class="st5" href="#/plan/bal"><small>' + X('Pulls', 'Lượt') + '</small><b>' + N(pullsOf(M.today.bal)) +
    (tix ? '<em>+' + N(tix) + X(' tickets', ' ticket') + '</em>' : '') + '</b></a>' +
    '<a class="st5" href="#/plan/bal"><small>' + X('Next 30 days', '30 ngày tới') + '</small><b>+' + N(M.thu30) + '</b></a>' +
    (low ? '<a class="st5' + (low.bal < 10000 ? ' w' : '') + '" href="#/plan/bal"><small>' + X('Lowest · ', 'Thấp nhất · ') + dm(low.d) + '</small><b>' + N(low.bal) + '</b></a>' : '') +
    '</div>';
}
function v5Art(c, t) {
  if (!c || !c.id) return '';
  if (t == 'S') {
    var s = ucSup(c.id);
    return s ? '<img class="sart" src="' + s + '" alt="" onerror="this.remove()">' : '';
  }
  return '<span class="glow5"></span><img class="rend" src="' + V5_RENDER + c.id + '.png" alt="" onerror="this.remove()">';
}
function v5Next() {
  var p = M.next, el = $('pullCard');
  if (!p) return;
  var tg = p.c.filter(function (c) { return c.tgt && c.id; });
  if (!tg.length) tg = p.c.filter(function (c) { return c.id; });
  var main = tg[0] || {},
    title = tg.map(function (c) { return v5Short(p.t == 'S' ? M.supName[c.id] || c.n : M.umaName[c.id] || c.n); }).slice(0, 2).join(' · ') || bnName(p);
  var a = M.prevPull, b = p.ntx, pos = Math.max(0.04, Math.min(1, (TODAY - a) / Math.max(1, b - a)));
  el.className = 'v5next le';
  el.removeAttribute('style');
  el.innerHTML =
    '<div class="v5h2"><span>' + X('Next pull', 'Pull kế tiếp') + '</span><a href="#/plan">' + X('Plan', 'Kế hoạch') + ' ›</a></div>' +
    '<div class="nx"><a class="art5 ' + (p.t == 'S' ? 'ts' : 'tu') + '" href="#/banners/bn-' + p.s + '">' + v5Art(main, p.t) + '</a>' +
    '<div class="nb"><div class="nt">' + esc(String(title).replace(/ #\d+$/, '')) + '</div>' +
    '<div class="nm">' + dm(p.s) + ' – ' + dm(p.e) + ' · ' + X('in ' + (b - TODAY) + ' days', 'còn ' + (b - TODAY) + ' ngày') +
    (p.lp ? ' · pity ' + N(p.lp) : '') + '</div>' +
    '<div class="fr"><span>' + X('Before', 'Trước') + '</span><span>' + X('After', 'Sau') + ' · −' + N(p.cost) + '</span></div>' +
    '<div class="fv"><span>' + N(p.before) + '</span><span>' + N(p.after) + ' ' + gradeB(p.after) + '</span></div>' +
    '<div class="bar5"><i style="width:' + Math.round(pos * 100) + '%"></i></div></div></div>';
}

/* ---------- Plan: thẻ pull plan ---------- */
function v5Short(n) {
  return String(n || '').replace(/\s*\[[^\]]*\]/g, '').replace(/\s*[–-]\s*(Speed|Stamina|Power|Guts|Wit|Wisdom|Pal|Group)\b/i, '').replace(/\s*#\d+$/, '').trim();
}
function v5Scn() {
  var el = $('scn');
  if (!el) return;
  if (el.querySelector('.v5grid')) return;
  var rows = el.querySelectorAll('.scr');
  if (!rows.length) return;
  var byKey = {};
  M.B.concat(M.pulls).forEach(function (b) { byKey[scnKey(b)] = b; });
  var itm = {};
  (window.SCN_ITEMS || []).forEach(function (it) { itm[scnKey(it.b)] = it; });
  var cards = [].map.call(rows, function (r) {
    var it = itm[r.getAttribute('data-k')], b = it ? it.b : byKey[r.getAttribute('data-k')];
    if (!b) return r.outerHTML;
    var on = it ? it.on : r.getAttribute('aria-pressed') == 'true', kind = it ? it.kind : r.getAttribute('data-kind');
    var tg = b.c.filter(function (c) { return c.tgt && c.id; });
    if (!tg.length) tg = b.c.filter(function (c) { return c.id; });
    tg = tg.slice(0, 2);
    var cost = it ? (it.est ? '≈ ' : '') + '−' + N(it.cost) : '';
    var after = it && it.on && it.bal != null ? '<b class="' + (it.bal < 0 ? 'bad' : '') + '">' + N(Math.round(it.bal)) + '</b>' + gradeB(it.bal) : '—';
    var x = dd(kind == 'pl' ? b.ntx || b.s : Math.max(b.s, TODAY));
    var art = b.t == 'S'
      ? tg.map(function (c, i) { var s = ucSup(c.id); return s ? '<img class="sart' + (i ? ' s2' : '') + '" src="' + s + '" alt="" loading="lazy" onerror="this.remove()">' : ''; }).join('')
      : (tg[0] ? '<span class="amb5" style="--a:url(' + V5_RENDER + tg[0].id + '.png)"></span><img class="rend" src="' + V5_RENDER + tg[0].id + '.png" alt="" loading="lazy" onerror="this.remove()">' : '');
    var two = b.t == 'S' && tg.length > 1;
    var name = tg.map(function (c) { return v5Short(b.t == 'S' ? M.supName[c.id] || c.n : M.umaName[c.id] || c.n); }).join(' · ') || bnName(b);
    if (V5.tab != 'all' && !on && kind == 'ad') return '';
    var lowCls = /bad|g-c/.test(after) ? ' low' : '';
    return (
      '<div class="v5pw' + (two ? ' stk' : '') + '"' + (two ? ' style="--b:url(' + ucSup(tg[1].id) + ')"' : '') + '>' +
      '<div class="v5pc le ' + (on ? '' : 'off') + lowCls + '" data-bk="' + esc(b.k) + '">' +
      '<div class="art6 ' + (b.t == 'S' ? 'ts' : 'tu') + '">' + art + '</div>' +
      (two ? '<span class="dots5"><i class="on"></i><i></i></span>' : '') +
      '<button class="scr chk5' + (on ? ' on' : '') + '" data-k="' + esc(scnKey(b)) + '" data-kind="' + kind + '" aria-pressed="' + on + '" title="' +
      (on ? X('Remove from plan', 'Bỏ khỏi kế hoạch') : X('Add to plan', 'Thêm vào kế hoạch')) + '">' + (on ? '✓' : '+') + '</button>' +
      '<div class="pb5"><div class="cal5 ' + (kind == 'pl' ? 'pl' : '') + '"><span>' + MONS[x.getUTCMonth()] + '</span><b>' + x.getUTCDate() + '</b></div>' +
      '<div class="pn5">' + esc(String(name).replace(/ #\d+$/, '')) + '</div>' +
      '<div class="pr5"><span class="pc5' + (on ? '' : ' dim') + '">' + esc(cost) + '</span>' +
      (on ? '<span class="pa5">→ ' + after + '</span>' : '<span class="pa5">' + X('Not planned', 'Chưa định') + '</span>') +
      '</div></div></div></div>'
    );
  });
  var nPl = [].filter.call(rows, function (r) { return r.getAttribute('data-kind') == 'pl'; }).length;
  var tabs = document.createElement('div');
  tabs.className = 'v5tabs';
  tabs.innerHTML = '<button data-t="pl" class="' + (V5.tab != 'all' ? 'on' : '') + '">' + X('Planned', 'Đã định') + '<b>' + nPl + '</b></button>' +
    '<button data-t="all" class="' + (V5.tab == 'all' ? 'on' : '') + '">' + X('All banners', 'Mọi banner') + '</button>';
  tabs.onclick = function (e) {
    var t = e.target.closest('[data-t]');
    if (!t) return;
    V5.tab = t.getAttribute('data-t');
    renderScn();
  };
  var sl = el.querySelector('.scrl');
  sl.parentNode.insertBefore(tabs, sl);
  if (V5.tab != 'all') { var mo = el.querySelector('.scmore'); if (mo) mo.hidden = true; }
  sl.className = 'scrl v5grid';
  sl.innerHTML = cards.join('');
  var sct = el.querySelector('.sct');
  if (sct) sct.remove();
}

/* ======================================================================
   5.1: Log nằm sau dữ liệu. Bấm vào con số (Carat hôm nay, Pull kế tiếp,
   thẻ Plan, CM) để mở một tấm kính nhỏ chỉ hỏi đúng số đó.
   Điện thoại: tấm kéo từ dưới lên. PC: khung nổi cạnh chỗ vừa bấm.
   Ghi vào NH giống hệt khung Log (nhQueue đẩy nhap.json, tính lại ngay).
   ====================================================================== */
var V51 = { kind: null };
function v51Full(tab) {
  v51Close();
  nhOpen(true);
  if (tab) nhSetTab(tab);
}
function v51Mob() {
  return window.matchMedia('(max-width: 700px)').matches;
}
function v51Box() {
  var w = $('v51');
  if (w) return w;
  w = document.createElement('div');
  w.id = 'v51';
  w.className = 'v51';
  w.hidden = true;
  w.innerHTML = '<div class="v51bg"></div><div class="v51p" role="dialog" aria-modal="true"></div>';
  document.body.appendChild(w);
  w.querySelector('.v51bg').onclick = v51Close;
  w.addEventListener('click', v51Click);
  w.addEventListener('input', v51Input);
  w.addEventListener('change', v51Change);
  w.addEventListener('submit', function (e) {
    e.preventDefault();
    if (V51.kind == 'bal') v51SaveBal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key == 'Escape' && !w.hidden && !(document.getElementById('umaPick') && !$('umaPick').hidden && $('umaPick').offsetParent)) v51Close();
  });
  window.addEventListener('resize', v51Place);
  window.addEventListener('scroll', v51Place, { passive: true });
  return w;
}
function v51Open(kind, anchor, arg) {
  var w = v51Box();
  if (kind == 'cm') V51 = { kind: kind, anchor: anchor, arg: arg, cm: v51CmLoad(arg), tab: null, dirty: false };
  else V51 = { kind: kind, anchor: anchor, arg: arg };
  v51Draw();
  w.hidden = false;
  document.body.classList.add('v51open');
  v51Place();
  requestAnimationFrame(function () { w.classList.add('on'); });
  var f = w.querySelector('[data-af]');
  if (f) { f.focus(); if (f.select) f.select(); }
}
function v51Close() {
  var w = $('v51');
  if (!w || w.hidden) return;
  if (V51.kind == 'cm' && V51.dirty) v51SaveCm();
  clearTimeout(V51.tm);
  if (V51.kind == 'pull' && V51.pend) v51PullFlush();
  w.classList.remove('on');
  w.hidden = true;
  document.body.classList.remove('v51open');
  V51 = { kind: null };
}
/* vẽ lại sau khi mô hình tính lại (số "sau banner" đổi theo) */
function v51Again() {
  var w = $('v51');
  if (!w || w.hidden || V51.kind != 'pull') return;
  var a = document.activeElement;
  if (a && w.contains(a) && a.tagName == 'INPUT') return;
  v51Draw();
}
function v51Draw() {
  var p = $('v51').querySelector('.v51p');
  p.innerHTML = '<i class="v51grab"></i>' + (V51.kind == 'bal' ? v51Bal() : V51.kind == 'pull' ? v51Pull() : v51Cm());
}
function v51Place() {
  var w = $('v51');
  if (!w || w.hidden) return;
  var p = w.querySelector('.v51p');
  if (v51Mob() || !V51.anchor || !V51.anchor.isConnected) {
    p.style.left = p.style.top = '';
    w.classList.toggle('mid', !v51Mob());
    return;
  }
  w.classList.remove('mid');
  var r = V51.anchor.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight, vw = innerWidth, vh = innerHeight;
  var x = Math.min(Math.max(16, r.left), vw - pw - 16), y = r.bottom + 12;
  if (y + ph > vh - 16) y = r.top - ph - 12;
  if (y < 16) {
    y = Math.min(Math.max(16, r.top), vh - ph - 16);
    x = r.right + 16 + pw < vw - 16 ? r.right + 16 : Math.max(16, (vw - pw) / 2);
  }
  p.style.left = Math.round(x) + 'px';
  p.style.top = Math.round(y) + 'px';
}
function v51Head(t, sub) {
  return '<div class="v51h"><div><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><button type="button" class="v51x" data-v51="x" aria-label="' + X('Close', 'Đóng') + '">×</button></div>';
}
function v51Row(lab, ctl) {
  return '<label class="v51r"><span>' + lab + '</span>' + ctl + '</label>';
}

/* ---------- Carat hôm nay ---------- */
function v51Bal() {
  var today = nhIso(TODAY),
    old = NH.sodu.filter(function (r) { return r.d == today && !r.del; })[0] || {},
    fc = nhForecast(TODAY),
    tr = D.tblSoCarat.filter(function (r) { return num(r['Ngày']) == TODAY; })[0] || {};
  var c = old.c != null ? old.c : fc != null ? Math.round(fc) : '',
    tu = old.tu != null ? old.tu : num(tr['Ticket Uma còn']) || 0,
    ts = old.ts != null ? old.ts : num(tr['Ticket Support còn']) || 0;
  return (
    v51Head(X('Carats today', 'Carat hôm nay'), dm(TODAY)) +
    '<form class="v51f" novalidate autocomplete="off">' +
    '<div class="v51big"><input name="c" type="number" min="0" step="1" inputmode="numeric" value="' + c + '" data-af aria-label="' + X('Free carats', 'Carat miễn phí') + '"></div>' +
    '<div class="v51hint" id="v51h">' + (old.c != null ? X('Saved today · edit to correct', 'Đã ghi hôm nay · sửa nếu sai') : X('Forecast · change it if the game shows another number', 'Dự báo · sửa nếu game khác')) + '</div>' +
    v51Row(X('Uma tickets', 'Ticket Uma'), OST.stepper('<input name="tu" type="number" min="0" step="1" inputmode="numeric" value="' + tu + '">')) +
    v51Row(X('Support tickets', 'Ticket Support'), OST.stepper('<input name="ts" type="number" min="0" step="1" inputmode="numeric" value="' + ts + '">')) +
    '<div class="v51m" id="v51m"></div>' +
    '<button class="v51go" type="submit">' + X('Save', 'Lưu') + '</button>' +
    '<button type="button" class="v51more" data-v51="full" data-t="bal">' + X('Paid carats, note, history', 'Carat trả phí, ghi chú, lịch sử') + ' ›</button>' +
    '</form>'
  );
}
function v51SaveBal() {
  var f = $('v51').querySelector('form'), m = $('v51m');
  var d = nhIso(TODAY), g = function (n) { return f[n].value === '' ? null : +f[n].value; };
  var c = g('c'), tu = g('tu'), ts = g('ts');
  var bad = [];
  if (c == null || !(c >= 0) || c % 1) bad.push(X('carats', 'carat'));
  if (tu == null || !(tu >= 0) || tu % 1) bad.push(X('Uma tickets', 'ticket Uma'));
  if (ts == null || !(ts >= 0) || ts % 1) bad.push(X('Support tickets', 'ticket Support'));
  if (bad.length) { m.className = 'v51m bad'; m.textContent = X('Check: ', 'Kiểm tra lại: ') + bad.join(', '); return; }
  var old = NH.sodu.filter(function (r) { return r.d == d && !r.del; })[0];
  var fc = nhForecast(TODAY), fc0 = old && old.fc != null ? old.fc : fc == null ? null : Math.round(fc);
  var pc = old && old.pc != null ? old.pc : nhPaid();
  var warn = nhWarn(c, fc0, tu, ts, pc), sig = [c, tu, ts].join('|');
  if (warn.length && f.dataset.ok != sig) {
    f.dataset.ok = sig;
    m.className = 'v51m warn';
    m.innerHTML = esc(warn.join(' · ')) + '. ' + X('Press <b>Save</b> again to keep it.', 'Bấm <b>Lưu</b> lần nữa nếu đúng.');
    return;
  }
  var r = { d: d, c: c, tu: tu, ts: ts, pc: pc == null ? null : pc, fc: fc0, at: new Date().toISOString() };
  NH.sodu = NH.sodu.filter(function (x) { return x.d != d; }).concat([r]);
  nhQueue();
  m.className = 'v51m ok';
  m.textContent = (old ? X('Updated', 'Đã sửa') : X('Saved', 'Đã ghi')) + ' ✓';
  setTimeout(function () { if (V51.kind == 'bal') v51Close(); }, 650);
}

/* ---------- Banner (Pull kế tiếp, thẻ Plan) ---------- */
function v51Bn(k) {
  return M.pulls.filter(function (b) { return b.k == k; })[0] || M.B.filter(function (b) { return b.k == k; })[0] || null;
}
function v51Pull() {
  var b = v51Bn(V51.arg);
  if (!b) return v51Head(X('Banner', 'Banner')) + '<p class="v51hint">' + X('This banner is no longer in the list.', 'Banner này không còn trong danh sách.') + '</p>';
  var tg = b.c.filter(function (c) { return c.tgt && c.id; });
  if (!tg.length) tg = b.c.filter(function (c) { return c.id; });
  var name = tg.slice(0, 2).map(function (c) { return v5Short(b.t == 'S' ? M.supName[c.id] || c.n : M.umaName[c.id] || c.n); }).join(' · ') || bnName(b);
  var p = nhIsPull(b), w = nhPullOf(b), n = nhActual(b), ended = b.e < TODAY, live = b.s <= TODAY && !ended;
  var th = tg[0] ? (b.t == 'S' ? '<img src="' + ucSup(tg[0].id) + '" alt="" onerror="this.remove()">' : '<img class="r" src="' + V5_RENDER + tg[0].id + '.png" alt="" onerror="this.remove()">') : '';
  var h =
    '<div class="v51bn"><span class="v51th ' + (b.t == 'S' ? 'ts' : 'tu') + '">' + th + '</span><div><b>' + esc(String(name).replace(/ #\d+$/, '')) + '</b><small>' +
    dm(b.s) + ' – ' + dm(b.e) + (live ? ' · ' + X('live', 'đang chạy') : ended ? ' · ' + X('ended', 'đã hết') : '') + '</small></div>' +
    '<button type="button" class="v51x" data-v51="x" aria-label="' + X('Close', 'Đóng') + '">×</button></div>';
  if (!ended)
    h += '<div class="v51seg"><button type="button" data-v51="pull" class="' + (p ? 'on' : '') + '">Pull</button><button type="button" data-v51="skip" class="' + (p ? '' : 'on') + '">' + X('Skip', 'Bỏ qua') + '</button></div>';
  if (p && !ended)
    h += v51Row(X('Copies (pity)', 'Số pity'), OST.stepper('<input type="number" min="0" max="5" step="1" inputmode="numeric" data-v51n="po" value="' + (w && w.po != null ? w.po : '') + '" placeholder="' + nhPityDef(b) + '">'));
  if (p && (live || ended)) {
    h += v51Row(X('Pulls used', 'Lượt đã dùng'), OST.stepper('<input type="number" min="0" step="10" inputmode="numeric" data-v51n="n" value="' + (n == null ? '' : n) + '" placeholder="' + N(b.lp != null ? b.lp : nhK('LuotPity', 200)) + '">'));
    h += v51Row(X('Paid with paid carats', 'Trả bằng carat trả phí'), OST.stepper('<input type="number" min="0" step="1" inputmode="numeric" data-v51n="pp" value="' + (w && w.pp != null ? w.pp : '') + '" placeholder="0">'));
  }
  var cur = M.pulls.filter(function (x) { return x.k == b.k; })[0];
  if (p && cur && cur.after != null)
    h += '<div class="v51out"><span>' + X('After this banner', 'Sau banner') + '</span><b>' + N(cur.after) + '</b>' + gradeB(cur.after) + '</div>';
  else if (!p) h += '<div class="v51out dim"><span>' + X('Not in your plan', 'Không nằm trong kế hoạch') + '</span></div>';
  h += '<button type="button" class="v51more" data-v51="full" data-t="ban">' + X('All banners & selectors', 'Mọi banner & selector') + ' ›</button>';
  return h;
}
function v51PullFlush() {
  var b = v51Bn(V51.arg), q = V51.pend;
  V51.pend = null;
  if (!b || !q) return;
  if ('po' in q) nhSetPity(b, q.po);
  if ('n' in q) nhSetActual(b, q.n);
  if ('pp' in q) nhSetPaid(b, q.pp);
}

/* ---------- CM: vé từng vòng, chung kết, đội hình ---------- */
function v51CmRow(n) {
  return (D.tblCM || []).filter(function (r) { return r['CM'] == n; })[0] || null;
}
function v51CmNow() {
  var L = (D.tblCM || []).filter(function (r) { return num(r['Kết thúc (Global)']) != null && num(r['Bắt đầu (Global)']) != null; })
    .sort(function (a, b) { return a['Bắt đầu (Global)'] - b['Bắt đầu (Global)']; });
  return L.filter(function (r) { return r['Kết thúc (Global)'] >= TODAY - 2; })[0] || L[L.length - 1] || null;
}
function v51CmLoad(n) {
  var k = 'CM-' + n, w = nhPvpOf(k), xl = (D.tblNhatKy || []).filter(function (r) { return nhPvpKey(r) == k; })[0];
  var s = xl ? nhPvpState(xl) : { rank: w ? w.rank || '' : '', me: w ? w.me || '' : '', opp: w ? w.opp || '' : '', w: w ? w.w : null, n: w ? w.n : null };
  var t = w && w.t ? JSON.parse(JSON.stringify(w.t)) : [[], []];
  while (t.length < 2) t.push([]);
  [0, 1].forEach(function (i) { if (!t[i].length) t[i].push([null, null, null, null, null]); t[i] = t[i].map(function (x) { x = x.slice(0, 5); while (x.length < 5) x.push(null); return x; }); });
  var team = nhTeamOf(k).slots.map(function (x) { return x.slice(); });
  while (team.length < 3) team.push(['', '']);
  return { k: k, n: n, rank: s.rank, me: s.me, opp: s.opp, w0: s.w, n0: s.n, t: t, team: team };
}
var V51_GRP = [
  ['A', ['Champion', 'Second', 'Third']],
  ['B', ['Group B 1st', 'Group B 2nd', 'Group B 3rd']],
  ['O', ['Open League 1st', 'Open League 2nd', 'Open League 3rd']],
];
function v51Grp(rank) {
  for (var i = 0; i < V51_GRP.length; i++) { var j = V51_GRP[i][1].indexOf(rank); if (j >= 0) return [i, j]; }
  return rank == 'Không tham gia' ? [-1, -1] : null;
}
function v51Tally(t) {
  var w = 0, n = 0;
  t.forEach(function (rd) { rd.forEach(function (tk) { tk.forEach(function (v) { if (v != null) { n++; if (v) w++; } }); }); });
  return { w: w, n: n };
}
function v51Cm() {
  var S = V51.cm, r = v51CmRow(S.n), sc = r ? cmSched(r) : null, now = nowVN();
  if (!V51.tab) V51.tab = !sc || now < sc[2][1] ? 0 : now < sc[4][1] ? 1 : 2;
  var tab = V51.tab;
  var h = v51Head('CM ' + esc(String(S.n)) + (r && r['Cup'] ? ' · ' + esc(r['Cup']) : ''), sc ? 'Round 1 ' + dm(Math.floor(sc[1][1] + 1e-9)) + ' · Finals ' + dm(Math.floor(sc[4][1] + 1e-9)) : '');
  h += '<div class="v51seg">' + ['Round 1', 'Round 2', 'Finals'].map(function (x, i) { return '<button type="button" data-v51="tab" data-i="' + i + '" class="' + (i == tab ? 'on' : '') + '">' + x + '</button>'; }).join('') + '</div>';
  if (tab < 2) {
    h += '<div class="v51tks">' + S.t[tab].map(function (tk, i) {
      var w = 0, n = 0;
      tk.forEach(function (v) { if (v != null) { n++; if (v) w++; } });
      return '<div class="v51tk"><span>' + X('Ticket ', 'Vé ') + (i + 1) + '</span><div class="bx">' + tk.map(function (v, j) {
        return '<button type="button" data-v51="box" data-i="' + i + '" data-j="' + j + '" class="' + (v == null ? 'e' : v ? 'w' : 'l') + '" aria-label="' + (v == null ? X('empty', 'trống') : v ? X('win', 'thắng') : X('loss', 'thua')) + '">' + (v == null ? '' : v ? 'W' : 'L') + '</button>';
      }).join('') + '</div><b>' + (n ? w + '/' + n : '–') + '</b></div>';
    }).join('') + '</div>';
    if (S.t[tab].length < 12) h += '<button type="button" class="v51add" data-v51="addtk">+ ' + X('Ticket', 'Vé') + '</button>';
    h += '<div class="v51team"><span class="v51lab">' + X('Team', 'Đội hình') + '</span>' + S.team.map(function (x, i) {
      return '<div class="v51slot"><input data-v51u="' + i + '" list="nhUmaMe" value="' + esc(x[0]) + '" placeholder="Uma ' + (i + 1) + '"><select data-v51s="' + i + '"><option value="">' + X('Style', 'Chiến thuật') + '</option>' +
        NH_STY.map(function (y) { return '<option' + (y == x[1] ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>';
    }).join('') + '</div>';
  } else {
    var g = v51Grp(S.rank);
    h += '<span class="v51lab">' + X('Final group', 'Bảng chung kết') + '</span><div class="v51seg sm">' +
      [X('Group A', 'Bảng A'), X('Group B', 'Bảng B'), X('Open', 'Open'), X('No finals', 'Không vào')].map(function (x, i) {
        var gi = i == 3 ? -1 : i;
        return '<button type="button" data-v51="grp" data-i="' + gi + '" class="' + (g && g[0] == gi ? 'on' : '') + '">' + x + '</button>';
      }).join('') + '</div>';
    if (g && g[0] >= 0)
      h += '<span class="v51lab">' + X('Place', 'Hạng') + '</span><div class="v51seg sm">' + ['1st', '2nd', '3rd'].map(function (x, j) {
        return '<button type="button" data-v51="plc" data-i="' + j + '" class="' + (g[1] == j ? 'on' : '') + '">' + x + '</button>';
      }).join('') + '</div>';
    h += v51Row(X('My best Uma', 'Uma của tôi về cao nhất'), '<input data-v51f="me" list="nhUmaMe" value="' + esc(S.me) + '">');
    h += v51Row(X('Top opponent', 'Đối thủ về cao nhất'), '<input data-v51f="opp" list="nhUmaAll" value="' + esc(S.opp) + '">');
  }
  var T = v51Tally(S.t), tw = T.n ? T.w : S.w0, tn = T.n ? T.n : S.n0;
  h += '<div class="v51tot"><span>' + X('Group stage', 'Vòng bảng') + '</span><b>' + (tn ? tw + ' / ' + tn : '–') + '</b>' + (tn ? '<em>' + Math.round((tw / tn) * 100) + '%</em>' : '') + '</div>';
  h += '<button class="v51go" type="button" data-v51="done">' + X('Done', 'Xong') + '</button>';
  h += '<button type="button" class="v51more" data-v51="full" data-t="cm">' + X('LoH, notes, older seasons', 'LoH, ghi chú, mùa cũ') + ' ›</button>';
  return h;
}
function v51SaveCm() {
  var S = V51.cm;
  V51.dirty = false;
  var T = v51Tally(S.t);
  var t = S.t.map(function (rd) {
    var L = rd.map(function (tk) { var x = tk.slice(); while (x.length && x[x.length - 1] == null) x.pop(); return x; });
    while (L.length && !L[L.length - 1].length) L.pop();
    return L;
  });
  var old = nhPvpOf(S.k) || {};
  var rec = Object.assign({}, old, {
    k: S.k, rank: S.rank || '', me: S.me || '', opp: S.opp || '',
    w: T.n ? T.w : S.w0 == null ? null : S.w0, n: T.n ? T.n : S.n0 == null ? null : S.n0,
    at: new Date().toISOString(),
  });
  if (t[0].length || t[1].length) rec.t = t; else delete rec.t;
  NH.pvp = NH.pvp.filter(function (x) { return x.k != S.k; }).concat([rec]);
  var slots = S.team.filter(function (x) { return x[0]; }).map(function (x) { return [x[0], x[1] || '']; });
  if (JSON.stringify(slots) != JSON.stringify(nhTeamOf(S.k).slots))
    NH.team = NH.team.filter(function (x) { return x.k != S.k; }).concat([{ k: S.k, slots: slots, at: rec.at }]);
  nhQueue();
}

/* ---------- sự kiện ---------- */
function v51Click(e) {
  var b = e.target.closest('[data-v51]');
  if (!b) return;
  var a = b.getAttribute('data-v51'), S = V51.cm;
  if (a == 'x') return v51Close();
  if (a == 'full') return v51Full(b.getAttribute('data-t'));
  if (V51.kind == 'pull') {
    var bn = v51Bn(V51.arg);
    if (!bn) return;
    if (a == 'pull' || a == 'skip') { nhSetPull(bn, a == 'pull' ? 'Pull' : 'Không'); return; }
  }
  if (V51.kind != 'cm') return;
  if (a == 'done') return v51Close();
  if (a == 'tab') V51.tab = +b.getAttribute('data-i');
  else if (a == 'box') {
    var tk = S.t[V51.tab][+b.getAttribute('data-i')], j = +b.getAttribute('data-j');
    tk[j] = tk[j] == null ? 1 : tk[j] ? 0 : null;
    V51.dirty = true;
  } else if (a == 'addtk') { S.t[V51.tab].push([null, null, null, null, null]); V51.dirty = true; }
  else if (a == 'grp') {
    var gi = +b.getAttribute('data-i'), g = v51Grp(S.rank);
    S.rank = gi < 0 ? 'Không tham gia' : V51_GRP[gi][1][g && g[1] >= 0 ? g[1] : 0];
    V51.dirty = true;
  } else if (a == 'plc') {
    var g2 = v51Grp(S.rank);
    if (g2 && g2[0] >= 0) S.rank = V51_GRP[g2[0]][1][+b.getAttribute('data-i')];
    V51.dirty = true;
  }
  var sc = $('v51').querySelector('.v51p').scrollTop;
  v51Draw();
  $('v51').querySelector('.v51p').scrollTop = sc;
  v51Place();
}
function v51Input(e) {
  var t = e.target;
  if (V51.kind == 'bal' && t.name == 'c') {
    var h = $('v51h'), c = t.value.trim();
    if (h) {
      h.innerHTML = c === '' ? '' : nhHint(+c);
      var fc = nhForecast(TODAY), far = c !== '' && fc != null && fc > 0 && Math.abs(+c - fc) > Math.max(5000, 0.2 * fc);
      h.className = 'v51hint' + (far ? ' w' : '');
    }
  }
  if (V51.kind == 'cm') v51CmField(t);
}
function v51CmField(t) {
  var S = V51.cm;
  if (t.hasAttribute('data-v51u')) { S.team[+t.getAttribute('data-v51u')][0] = t.value.trim(); V51.dirty = true; }
  if (t.hasAttribute('data-v51s')) { S.team[+t.getAttribute('data-v51s')][1] = t.value; V51.dirty = true; }
  if (t.hasAttribute('data-v51f')) { S[t.getAttribute('data-v51f')] = t.value.trim(); V51.dirty = true; }
}
function v51Change(e) {
  var t = e.target;
  if (V51.kind == 'cm') return v51CmField(t);
  if (V51.kind != 'pull' || !t.hasAttribute('data-v51n')) return;
  var k = t.getAttribute('data-v51n'), v = t.value === '' ? null : +t.value;
  if (v != null && !(v >= 0 && v % 1 === 0)) { t.classList.add('bad'); return; }
  t.classList.remove('bad');
  V51.pend = V51.pend || {};
  V51.pend[k] = v;
  clearTimeout(V51.tm);
  V51.tm = setTimeout(function () { if (V51.kind == 'pull') v51PullFlush(); }, 700);
}

/* ---------- gắn chỗ bấm trên trang ---------- */
function v51Tap(el, fn) {
  if (!el || el.dataset.v51t) return;
  el.dataset.v51t = 1;
  el.classList.add('v51tap');
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.addEventListener('click', function (e) {
    if (e.target.closest('a,button:not(.v51tap)') && e.target.closest('a,button') != el) return;
    e.preventDefault();
    fn(el, e);
  });
  el.addEventListener('keydown', function (e) { if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); fn(el, e); } });
}
function v51Hook() {
  var hero = $('hero');
  if (hero && hero.classList.contains('v5hero')) {
    var lab = hero.querySelector('.lab');
    if (lab && !lab.querySelector('.v5i')) lab.insertAdjacentHTML('beforeend', v5svg('pen'));
    v51Tap(hero.querySelector('.v.big'), function (el) { v51Open('bal', el); });
    v51Tap(lab, function () { v51Open('bal', hero.querySelector('.v.big')); });
  }
  var nx = $('pullCard');
  if (nx && nx.classList.contains('v5next') && M.next) {
    var nb = nx.querySelector('.nb');
    if (nb) {
      var tl = nb.querySelector('.nt');
      if (tl && !tl.querySelector('.v5i')) tl.insertAdjacentHTML('beforeend', v5svg('pen'));
      v51Tap(nb, function (el) { v51Open('pull', el, M.next.k); });
    }
  }
  [].forEach.call(document.querySelectorAll('.v5pc[data-bk] .art6'), function (a) {
    v51Tap(a, function (el) { v51Open('pull', el.closest('.v5pc'), el.closest('.v5pc').getAttribute('data-bk')); });
  });
  [].forEach.call(document.querySelectorAll('#soon .si[data-cm]'), function (si) {
    v51Tap(si, function (el) { v51Open('cm', el, +el.getAttribute('data-cm')); });
  });
  var nw = $('v5Now');
  if (nw && !nw.dataset.v51t) {
    nw.dataset.v51t = 1;
    nw.addEventListener('click', function (e) {
      var r = M.nextCM || v51CmNow();
      if (!r) return;
      e.preventDefault();
      v51Open('cm', nw, r['CM']);
    });
  }
}

/* ---------- 5.1: tự lấy vé CM từ file replay trong thư mục Champions meeting (chỉ PC) ----------
   Mỗi file = 1 trận. Kỳ CM + vòng suy ra từ giờ file so với lịch; 5 trận liên tiếp trong 1 vòng = 1 vé.
   File tên CM<n>.json (chung kết lưu tay) bỏ qua. Mã trận đã lấy (randomSeed) chỉ lưu trên máy này. */
var V51I = { busy: false };
async function v51Import() {
  if (V51I.busy || typeof RP == 'undefined' || !RP.dir || !window.M || !D || !D.tblCM) return;
  V51I.busy = true;
  try {
    if ((await RP.dir.queryPermission({ mode: 'read' })) != 'granted') return;
    var st = {};
    try { st = JSON.parse(localStorage.getItem('oishi-cmimp') || '{}') || {}; } catch (e) {}
    st.seen = st.seen || {}; st.files = st.files || {}; st.cm = st.cm || {};
    var add = [], fresh = {};
    for await (var ent of RP.dir.values()) {
      if (ent.kind != 'file' || !/\.json$/i.test(ent.name) || /^CM\s*\d+/i.test(ent.name)) continue;
      var f = await ent.getFile(), fk = ent.name + '|' + f.lastModified + '|' + f.size;
      fresh[fk] = 1;
      if (st.files[fk]) continue;
      st.files[fk] = 1;
      var d;
      try { d = rpNorm(JSON.parse(await f.text())); } catch (e) { continue; }
      if (!d || d.raceType != 'Champions' || !d.raceHorse) continue;
      var seed = String(d.randomSeed);
      if (st.seen[seed]) continue;
      st.seen[seed] = 1;
      var x = f.lastModified / 864e5 + 7 / 24 + 25569, hit = null;
      D.tblCM.forEach(function (r) {
        var sc = cmSched(r);
        if (sc && x >= sc[1][1] && x < sc[4][1] + 2) hit = [r, sc];
      });
      if (!hit) continue;
      var sc = hit[1], rd = x < sc[2][1] ? 0 : x < sc[3][1] ? 1 : -1;
      if (rd < 0) continue; /* chung kết: không tính vào vé */
      var mine = {};
      (d.playerTeamMemberArray || []).forEach(function (h) { mine[h.horseIndex] = 1; });
      var win = d.raceHorse.some(function (h) { return mine[h.horseIndex] && h.finishOrder === 0; }) ? 1 : 0;
      add.push({ k: 'CM-' + hit[0]['CM'], r: rd, w: win, ms: f.lastModified });
    }
    Object.keys(st.files).forEach(function (k) { if (!fresh[k]) delete st.files[k]; });
    if (add.length) {
      add.sort(function (a, b) { return a.ms - b.ms; });
      var byK = {};
      add.forEach(function (a) { (byK[a.k] = byK[a.k] || []).push(a); });
      var msg = [];
      Object.keys(byK).forEach(function (k) {
        var old = nhPvpOf(k), xl = (D.tblNhatKy || []).filter(function (r) { return nhPvpKey(r) == k; })[0];
        var base = old || (xl ? nhPvpState(xl) : {});
        var rec = { k: k, rank: base.rank || '', me: base.me || '', opp: base.opp || '' };
        if (old) rec = Object.assign({}, old);
        var t = rec.t ? JSON.parse(JSON.stringify(rec.t)) : [[], []];
        while (t.length < 2) t.push([]);
        var S = st.cm[k] = st.cm[k] || { ix: [[], []], last: [0, 0] }, nt = 0;
        byK[k].forEach(function (a) {
          var R = t[a.r], li = S.ix[a.r][S.ix[a.r].length - 1], tk = li != null ? R[li] : null;
          if (tk && S.last[a.r] < 5) {
            var j = tk.indexOf(null);
            if (j >= 0) tk[j] = a.w; else if (tk.length < 5) tk.push(a.w); else tk = null;
            if (tk) { S.last[a.r]++; return; }
          }
          R.push([a.w]); S.ix[a.r].push(R.length - 1); S.last[a.r] = 1; nt++;
        });
        var T = v51Tally(t);
        rec.t = t; rec.w = T.w; rec.n = T.n; rec.at = new Date().toISOString();
        NH.pvp = NH.pvp.filter(function (z) { return z.k != k; }).concat([rec]);
        msg.push(k.replace('-', ' ') + ': +' + byK[k].length + X(' races', ' trận'));
      });
      nhQueue();
      v51Toast(X('Added from replays · ', 'Đã thêm từ replay · ') + msg.join(' · '));
    }
    localStorage.setItem('oishi-cmimp', JSON.stringify(st));
  } catch (e) {
    console.log('cm import', e);
  } finally {
    V51I.busy = false;
  }
}
function v51Toast(t) {
  var el = $('v51toast');
  if (!el) { el = document.createElement('div'); el.id = 'v51toast'; el.className = 'v51toast'; document.body.appendChild(el); }
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(V51I.tt);
  V51I.tt = setTimeout(function () { el.classList.remove('on'); }, 5000);
}
(function () {
  if (typeof rpConnect != 'function') return;
  var _rc = rpConnect;
  rpConnect = async function () { var r = await _rc.apply(this, arguments); v51Import(); return r; };
  document.addEventListener('visibilitychange', function () { if (document.visibilityState == 'visible') setTimeout(v51Import, 1500); });
})();

/* ---------- gắn vào renderAll ---------- */
(function () {
  var _ra = renderAll;
  renderAll = function () {
    _ra.apply(this, arguments);
    try {
      v5Shell();
      v5Date();
      v5Hero();
      v5Next();
      v5Scn();
      v5Now();
      v5Active();
      v51Hook();
      v51Again();
    } catch (e) {
      console.error('v5', e);
    }
  };
  var _rs = renderScn;
  renderScn = function () {
    _rs.apply(this, arguments);
    try { v5Scn(); v51Hook(); } catch (e) { console.error('v5', e); }
  };
  setInterval(function () { if (window.M && M.nextCM) v5Now(); }, 30000);
})();
