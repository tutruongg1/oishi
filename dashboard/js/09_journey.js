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
        X('Undated', 'Chưa có ngày') +
        '</div><ul>' +
        U.map(function (x) {
          return '<li>' + tag(x) + ' ' + esc(x.t) + '</li>';
        }).join('') +
        '</ul></div>';
  }
  $('jOut').innerHTML = h;
}
