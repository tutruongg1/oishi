/* Oishi 5.x: các trang Banners và CM dựng thẳng từ dữ liệu (không sửa đè HTML cũ).
   Thẻ ảnh 3:4 dùng chung với Plan. Chạy sau 17_v5.js. */
'use strict';

function v6Art(b, tg) {
  if (b.t == 'S')
    return tg.map(function (c, i) { var s = ucSup(c.id); return s ? '<img class="sart' + (i ? ' s2' : '') + '" src="' + s + '" alt="" loading="lazy" onerror="this.remove()">' : ''; }).join('');
  return tg[0] ? '<span class="amb5" style="--a:url(' + V5_RENDER + tg[0].id + '.png)"></span><img class="rend" src="' + V5_RENDER + tg[0].id + '.png" alt="" loading="lazy" onerror="this.remove()">' : '';
}
function v6Tg(b) {
  var tg = b.c.filter(function (c) { return c.tgt && c.id; });
  if (!tg.length) tg = b.c.filter(function (c) { return c.id; });
  return tg.slice(0, 2);
}
function v6Name(b, tg) {
  return tg.map(function (c) { return v5Short(b.t == 'S' ? M.supName[c.id] || c.n : M.umaName[c.id] || c.n); }).join(' · ') || v5Short(bnName(b));
}
/* thẻ banner: o = { on, date, foot (html dòng dưới), btn (html nút góc) } */
function v6Card(b, o) {
  var tg = v6Tg(b), two = b.t == 'S' && tg.length > 1, x = dd(o.date);
  return (
    '<div class="v5pw' + (two ? ' stk' : '') + '"' + (two ? ' style="--b:url(' + ucSup(tg[1].id) + ')"' : '') + '>' +
    '<div class="v5pc le ' + (o.on ? '' : 'off') + '" data-bk="' + esc(b.k) + '">' +
    '<div class="art6 ' + (b.t == 'S' ? 'ts' : 'tu') + '">' + v6Art(b, tg) + '</div>' +
    (two ? '<span class="dots5"><i class="on"></i><i></i></span>' : '') + (o.btn || '') +
    '<div class="pb5">' + (o.noCal ? '' : '<div class="cal5' + (o.on ? ' pl' : '') + '"><span>' + MONS[x.getUTCMonth()] + '</span><b>' + x.getUTCDate() + '</b></div>') +
    '<div class="pn5">' + esc(String(v6Name(b, tg)).replace(/ #\d+$/, '')) + '</div>' + (o.foot || '') + '</div></div></div>'
  );
}

/* ---------- Banners ---------- */
function v6Banners() {
  var el = $('bcols');
  if (!el) return;
  var L = M.B.filter(function (b) {
    var p = nhIsPull(b);
    return b.e >= TODAY && (bnF != 'pull' || p) && (bnF != 'free' || b.free > 0);
  });
  var byS = {}, days = [];
  L.forEach(function (b) { if (!byS[b.s]) { byS[b.s] = []; days.push(b.s); } byS[b.s].push(b); });
  days.sort(function (a, b) { return a - b; });
  var pk = {};
  M.pulls.forEach(function (p) { pk[p.k] = p; });
  var lim = bnMore ? days.length : Math.min(days.length, 10), h = '', lastM = '';
  days.slice(0, lim).forEach(function (d, di) {
    var g = byS[d].sort(function (a, b) { return a.t == b.t ? 0 : a.t == 'U' ? -1 : 1; }), e = Math.max.apply(null, g.map(function (b) { return b.e; }));
    var m = monthLabel(Math.max(d, TODAY));
    if (m != lastM) { h += '<h3 class="v6m">' + m + '</h3>'; lastM = m; }
    var dot = g[0].dot ? String(g[0].dot).replace(/[,\s]*part\s*\d+/i, '') : '';
    var live = d <= TODAY;
    h += '<section class="v6day" id="bn-' + d + '"><div class="v6dh"><div class="v6dt"><b>' + dd(d).getUTCDate() + '</b><span>' + MONS[dd(d).getUTCMonth()] + '</span></div><div class="v6dn">' +
      (dot ? '<b>' + esc(dot) + '</b>' : '<b>' + X('New banners', 'Banner mới') + '</b>') + '<small>' + dm(d) + ' – ' + dm(e) + '</small></div>' +
      '<span class="v6left' + (live ? ' on' : '') + '">' + (live ? X((e - TODAY) + ' days left', 'còn ' + (e - TODAY) + ' ngày') : X('in ' + (d - TODAY) + ' days', 'còn ' + (d - TODAY) + ' ngày nữa')) + '</span></div>' +
      '<div class="v6body"><div class="scrl v5grid" style="--n:' + g.length + '">' + g.map(function (b) {
        var on = nhIsPull(b), p = pk[b.k];
        var foot = on && p && p.after != null
          ? '<div class="pr5"><span class="pc5">−' + N(Math.round(p.cost || 0)) + '</span><span class="pa5">→ <b class="' + (p.after < 0 ? 'bad' : '') + '">' + N(Math.round(p.after)) + '</b>' + gradeB(p.after) + '</span></div>'
          : b.free > 0 ? '<div class="pr5"><span class="pa5">' + N(b.free) + X(' free pulls', ' lượt miễn phí') + '</span></div>' : '';
        var btn = live && b.e < TODAY ? '' : '<button class="chk5' + (on ? ' on' : '') + '" data-bnp="' + esc(b.k) + '" aria-pressed="' + on + '" title="' + (on ? X('Planned · tap to skip', 'Đã định · bấm để bỏ') : X('Add to plan', 'Thêm vào kế hoạch')) + '">' + (on ? '✓' : '+') + '</button>';
        return v6Card(b, { on: true, date: d, foot: foot, btn: btn, noCal: 1 });
      }).join('') + '</div>';
    var d1 = days[di + 1] != null ? days[di + 1] : d + 14, ev = evRows(di == 0 ? Math.min(d, TODAY) : d, d1);
    h += (ev ? '<details class="v6ev"' + (v51Mob() ? '' : ' open') + '><summary>' + X('Events & rewards', 'Sự kiện & phần thưởng') + '</summary>' + ev + '</details>' : '') + '</div></section>';
  });
  if (!days.length) h = '<p class="mut">' + X('Nothing matches this filter.', 'Không có banner nào khớp bộ lọc.') + '</p>';
  if (days.length > 10)
    h += '<button class="more" data-more="1">' + (bnMore ? X('Show less', 'Thu gọn') : X('Show ' + (days.length - lim) + ' more dates', 'Xem thêm ' + (days.length - lim) + ' đợt')) + '</button>';
  el.className = 'bnl v6bn';
  el.innerHTML = h;
  $('bnCount').textContent = X(lim + ' of ' + days.length + ' dates', lim + '/' + days.length + ' đợt');
  if (!el.dataset.v6) {
    el.dataset.v6 = 1;
    el.addEventListener('click', function (e) {
      var bt = e.target.closest('[data-bnp]');
      if (!bt) return;
      e.preventDefault();
      e.stopPropagation();
      var b = M.B.filter(function (x) { return x.k == bt.getAttribute('data-bnp'); })[0];
      if (b) nhSetPull(b, nhIsPull(b) ? 'Không' : 'Pull');
    }, true);
  }
}

/* ---------- CM: nút nhập kết quả ngay đầu trang ---------- */
function v6CM() {
  var sec = $('sec-cm');
  if (!sec) return;
  var r = M.nextCM || v51CmNow();
  var h2 = sec.querySelector('h2');
  var b = $('v6cmLog');
  if (!r) { if (b) b.remove(); return; }
  if (!b) {
    b = document.createElement('button');
    b.id = 'v6cmLog';
    b.className = 'v6pill';
    h2.parentNode.insertBefore(b, h2.nextSibling);
    b.onclick = function () { var x = M.nextCM || v51CmNow(); if (x) v51Open('cm', b, x['CM']); };
  }
  var w = nhPvpOf('CM-' + r['CM']), T = w && w.n ? ' · ' + w.w + '/' + w.n : '';
  b.innerHTML = v5svg('pen') + '<span>' + X('Record CM ' + r['CM'] + ' results', 'Nhập kết quả CM ' + r['CM']) + T + '</span>';
}

(function () {
  var _rb = renderBanners;
  renderBanners = function () {
    try { v6Banners(); } catch (e) { console.error('v6', e); _rb.apply(this, arguments); }
    try { v51Hook(); } catch (e) {}
  };
  var _rc = renderCM;
  renderCM = function () {
    _rc.apply(this, arguments);
    try { v6CM(); } catch (e) { console.error('v6', e); }
  };
})();
