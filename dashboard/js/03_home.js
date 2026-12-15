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
/* Phiên bản từ v4.0 trở đi ghi ở đây (không còn sheet Changelog) */
var CL_WEB = [
  { 'Phiên bản': 'v4.0', Ngày: 46370, Loại: 'Thêm', 'Nội dung': 'Chạy bằng dữ liệu tải về (carat calc + GameTora), tự dựng danh mục trên web.' },
  { 'Phiên bản': 'v4.1', Ngày: 46370, Loại: 'Thêm', 'Nội dung': 'Cài đặt chia 5 nhóm trên PC và điện thoại, thanh tác động lên số dư, ô nhập liệu gọn gàng hơn.' },
  { 'Phiên bản': 'v4.2', Ngày: 46370, Loại: 'Sửa', 'Nội dung': 'Tách hẳn Excel, bỏ các ghi chú phụ cho giao diện gọn và chuyên nghiệp.' },
  { 'Phiên bản': 'v6.0', Ngày: 46371, Loại: 'Thêm', 'Nội dung': 'Một app cho PC và điện thoại: trang điện thoại giờ chính là dashboard (cùng giao diện, cùng bộ tính), cài được như app (Thêm vào màn hình chính), mở được khi mất mạng. Banners và CM viết lại theo 5.x. File thời Excel đã cất vào Luu_tru.' },
  { 'Phiên bản': 'v5.1', Ngày: 46371, Loại: 'Thêm', 'Nội dung': 'Log nằm sau dữ liệu: bấm Carat hôm nay, Pull kế tiếp, thẻ Plan hoặc CM để nhập ngay tại chỗ; CM nhập theo từng vé (thắng/thua), chung kết theo bảng + hạng. Bỏ nút Log nổi; Log đầy đủ ở nút cài đặt.' },
  { 'Phiên bản': 'v5.0', Ngày: 46371, Loại: 'Thêm', 'Nội dung': 'Giao diện mới theo ColorOS: Home có ngày + âm lịch, thẻ carat lớn, pull kế tiếp; Plan có thẻ ảnh cho từng banner; nút Log nổi, dock trên điện thoại.' },
];
function whatsNew() {
  var V2 = {},
    order = [];
  var have = {};
  (D.tblChangelog || []).forEach(function (r) {
    have[String(r['Phiên bản'] || '').trim()] = 1;
  });
  (D.tblChangelog || []).concat(CL_WEB.filter(function (r) {
    return !have[r['Phiên bản']];
  })).forEach(function (r) {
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
    $('whatsnew').innerHTML = '<p class="mut">' + X('Nothing yet.', 'Chưa có.') + '</p>';
    return;
  }
  var li = function (a) {
    return a
      .map(function (x) {
        return '<li>' + esc(x.t) + '</li>';
      })
      .join('');
  };
  if (LANG != 'vi') {
    /* Tiếng Anh: mỗi phiên bản một dòng, chỉ tiêu đề ngắn (chi tiết tiếng Việt xem ở chế độ VI) */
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
      T('Chưa có banner Pull nào sắp tới.') +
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
      cm: r['CM'],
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
            '"' + (x.cm != null ? ' data-cm="' + x.cm + '"' : '') + '>' +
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
