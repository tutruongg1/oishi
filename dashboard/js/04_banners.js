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
          '+ ' + (small.length - lim) + ' more rewards',
          '+ ' + (small.length - lim) + ' phần thưởng khác',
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
              'Estimated as pulls × 150',
              'Ước tính số lượt × 150',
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
    '" id="bn-' + d + '"><div class="bnh"><div><h3>' +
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
