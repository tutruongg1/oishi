/* Trang Plan: biểu đồ số dư, kịch bản pull, thu chi theo tháng/tuần, kế hoạch pull, kiểm tra dữ liệu. */
'use strict';

/* ===== Pull scenarios: switch planned pulls off / add unplanned banners, see the balance change ===== */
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
  var balAt = function (d) {
    var r = M.S.filter(function (x) {
      return x.d == d;
    })[0];
    return r ? r.bal : null;
  };
  /* Một danh sách theo ngày: banner đã định pull + banner khác, bật/tắt để thử */
  var items = P.map(function (p) {
    var last = Math.max.apply(null, p.ev.length ? p.ev : [p.ntx]);
    return { b: p, d: p.ntx, kind: 'pl', on: !SCN.off[scnKey(p)], cost: Math.round(p.cost || 0), est: false,
      bal: p.after != null ? p.after + scnDelta(last) : null };
  }).concat(
    U.filter(function (b) {
      return SCN_ALL || b.s <= TODAY + 45 || SCN.add[scnKey(b)];
    }).map(function (b) {
      var d = Math.max(b.s, TODAY), v = balAt(d);
      return { b: b, d: d, kind: 'ad', on: !!SCN.add[scnKey(b)], cost: scnEst(b), est: true, bal: v != null ? v + scnDelta(d) : null };
    }),
  );
  items.sort(function (a, b) {
    return a.d - b.d || (a.kind == 'pl' ? -1 : 1);
  });
  window.SCN_ITEMS = items; /* 5.x đọc thẳng dữ liệu này để dựng thẻ ảnh */
  var row = function (it) {
    var b = it.b,
      tg = b.c.filter(function (c) {
        return c.tgt && c.id;
      });
    if (!tg.length)
      tg = b.c.filter(function (c) {
        return c.id;
      });
    var av = tg
      .slice(0, 2)
      .map(function (c) {
        return fr(c.id, '<img class="av" loading="lazy" src="' + cardSrc(c.id) + '" alt="" onerror="imgFb(this)">', 'sm');
      })
      .join('');
    var cls = it.on ? (it.kind == 'pl' ? 'pl on' : 'ad on') : it.kind == 'pl' ? 'pl off' : 'ad';
    return (
      '<button class="scr ' + cls + '" data-k="' + esc(scnKey(b)) + '" data-kind="' + it.kind + '" aria-pressed="' + it.on + '">' +
      '<span class="scb"></span>' +
      '<span class="scav">' + av + '</span>' +
      '<span class="scn2"><b>' + esc(bnName(b)) + '</b><small>' + (b.t == 'U' ? 'Uma' : 'Support') + ' · ' + fd(it.d) +
      '<span class="mc"> · ' + (it.est ? '≈ ' : '') + '−' + N(it.cost) + '</span>' + (it.kind == 'pl' ? ' · <i>' + X('Planned', 'Đã định') + '</i>' : '') + '</small></span>' +
      '<span class="r scc2">' + (it.est ? '≈ ' : '') + '−' + N(it.cost) + '</span>' +
      '<span class="r scb2">' + (it.on && it.bal != null ? '<b class="' + (it.bal < 0 ? 'bad' : '') + '">' + N(Math.round(it.bal)) + '</b>' + gradeB(it.bal) : '<span class="mut">—</span>') + '</span>' +
      '</button>'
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
  var nOther = U.length - U.filter(function (b) {
    return b.s <= TODAY + 45;
  }).length;
  el.innerHTML =
    '<div class="scs">' +
    cmp(X('Lowest balance, next 6 months', 'Số dư thấp nhất, 6 tháng tới'), lowP, lowS) +
    cmp(X('Balance in 6 months', 'Số dư sau 6 tháng'), endP, endS) +
    '</div>' +
    '<div class="sct"><span></span><span></span><span>Banner</span><span class="r">' + X('Carats', 'Carat') + '</span><span class="r">' + X('Balance after', 'Còn lại') + '</span></div>' +
    '<div class="scrl">' + items.map(row).join('') + '</div>' +
    '<div class="scf">' +
    (nOther > 0
      ? '<button class="scmore">' +
        (SCN_ALL
          ? X('Show only the next 45 days', 'Chỉ hiện 45 ngày tới')
          : X('Show all banners in the next 6 months', 'Hiện mọi banner trong 6 tháng tới')) +
        '</button>'
      : '') +
    (scnOn() ? '<button class="screset">' + X('Back to the current plan', 'Về lại kế hoạch hiện tại') + '</button>' : '') +
    '</div>';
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
  if (!$('plan')) return; /* đã gộp vào danh sách banner dưới biểu đồ số dư */
  var P = M.pulls.filter(function (p) {
    return p.ntx <= TODAY + 183;
  });
  if (!P.length) {
    $('plan').innerHTML =
      '<p class="mut">' +
      X('No banners planned.', 'Chưa có banner nào trong kế hoạch.') +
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
    ? '<p class="mut">' + X('No checks.', 'Không có mục kiểm tra.') + '</p>'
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
        '</tbody></table>';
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
    '</tbody></table></div>';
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
      X('Log your balance at least twice to compare.', 'Ghi số dư ít nhất 2 lần để so sánh.') +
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
      '<p class="mut">' + X('No monthly data.', 'Chưa có dữ liệu theo tháng.') + '</p>';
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
