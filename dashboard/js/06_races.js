/* Replay CM: đọc file Saved races/Champions meeting/CM<n>.json, chi tiết cuộc đua,
   biểu đồ kiểu Hakuraku (tốc độ, HP, kỹ năng) và "Finals analysis". */
'use strict';

var GTI = 'https://gametora.com/images/umamusume/';
function RT(k, p) {
  var t = LANG == 'vi' ? k : RT_EN[k] || k;
  if (p) for (var q in p) t = t.split('{' + q + '}').join(p[q]);
  return t;
}
var RACES = {},
  RP = { dir: null, n: 0, err: '' },
  SKN = null;
function rpNorm(o) {
  if (Array.isArray(o)) return o.map(rpNorm);
  if (o && typeof o == 'object') {
    var r = {};
    for (var k in o) {
      var m = k.match(/^<(.+)>k__BackingField$/),
        nk = m ? m[1] : k;
      nk = nk.replace(/^_+/, '');
      nk = nk.charAt(0).toLowerCase() + nk.slice(1);
      r[nk] = rpNorm(o[k]);
    }
    return r;
  }
  return o;
}
async function rpGunzip(b64) {
  var bin = atob(b64),
    u = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  var ds = new DecompressionStream('gzip');
  var buf = await new Response(new Blob([u]).stream().pipeThrough(ds)).arrayBuffer();
  return new DataView(buf);
}
function rpSim(v) {
  var o = 0,
    f32 = function () {
      var x = v.getFloat32(o, true);
      o += 4;
      return x;
    },
    i32 = function () {
      var x = v.getInt32(o, true);
      o += 4;
      return x;
    };
  var hml = i32();
  o = 4 + hml;
  f32();
  var hn = i32(),
    hfs = i32(),
    hrs = i32(),
    p1 = i32(),
    fc = i32(),
    fs = i32();
  o += p1;
  var fr = [];
  for (var f = 0; f < fc; f++) {
    var st = o,
      t = v.getFloat32(o, true),
      ds = [];
    var sp = [],
      hp = [],
      tm = [];
    for (var h = 0; h < hn; h++) {
      var q = st + 4 + h * hfs;
      ds.push(Math.round(v.getFloat32(q, true) * 10) / 10);
      if (hfs >= 12) {
        sp.push(v.getUint16(q + 6, true) / 100);
        hp.push(v.getUint16(q + 8, true));
        tm.push(v.getInt8(q + 10));
      }
    }
    fr.push([Math.round(t * 100) / 100, ds, sp, hp, tm]);
    o = st + fs;
  }
  var p2 = i32();
  o += p2;
  var res = [];
  for (var h2 = 0; h2 < hn; h2++) {
    var s2 = o;
    res.push({ fo: v.getInt32(s2, true), lsd: v.getFloat32(s2 + 18, true), rs: v.getUint8(s2 + 22) });
    o = s2 + hrs;
  }
  var p3 = i32();
  o += p3;
  var ec = i32(),
    ev = [],
    ev0 = [],
    ev2 = [];
  for (var e = 0; e < ec; e++) {
    var sz = v.getInt16(o, true);
    o += 2;
    var s3 = o,
      t2 = v.getFloat32(s3, true),
      ty = v.getInt8(s3 + 4),
      pc = v.getInt8(s3 + 5),
      ps = [];
    for (var q = 0; q < pc; q++) ps.push(v.getInt32(s3 + 6 + q * 4, true));
    if (ty == 3 && t2 > 0) ev.push([Math.round(t2 * 100) / 100, ps[0], ps[1]]);
    else if (ty == 3) ev0.push([0, ps[0], ps[1]]);
    else if (ty == 4 || ty == 5) ev2.push([Math.round(t2 * 100) / 100, ty, ps[0]]);
    o = s3 + sz;
  }
  return { fr: fr, res: res, ev: ev, ev0: ev0, ev2: ev2, v2: hfs >= 12 };
}
async function rpParse(name, text) {
  var m = name.match(/CM\s*(\d+)/i);
  if (!m) return null;
  var d = rpNorm(JSON.parse(text));
  if (!d.simDataBase64 || !d.raceHorse) return null;
  var sim = rpSim(await rpGunzip(d.simDataBase64)),
    cs = d.raceCourseSet || {},
    mine = {};
  (d.playerTeamMemberArray || []).forEach(function (h) {
    mine[h.horseIndex] = 1;
  });
  var horses = d.raceHorse.map(function (h) {
    var rh = h.responseHorseData || {};
    return {
      i: h.horseIndex,
      card: rh.card_id || rh.cardId || 0,
      name: h.charaName,
      fo: h.finishOrder,
      t: h.finishTimeScaled,
      dt: h.finishDiffTimeFromPrev,
      mine: mine[h.horseIndex] ? 1 : 0,
      post: h.postNumber,
      lsd: (sim.res[h.horseIndex] || {}).lsd,
      rs: rh.running_style || 0,
    };
  });
  var pc = d.phaseCalculator || {};
  return {
    cm: +m[1],
    dist: cs.distance,
    ground: cs.ground,
    weather: d.weather,
    season: d.season,
    cond: d.groundCondition,
    horses: horses,
    fr: sim.fr,
    ev: sim.ev,
    ev0: sim.ev0,
    ev2: sim.ev2,
    v2: sim.v2,
    mid: pc.phaseMiddleStartDistance || (cs.distance || 0) / 6,
    last: pc.phaseLastStartDistance || 0,
    end: pc.phaseEndStartDistance || 0,
  };
}
async function rpLoadDir(dir) {
  var n = 0,
    out = {};
  for await (var ent of dir.values()) {
    if (ent.kind != 'file' || !/^CM\s*\d+.*\.json$/i.test(ent.name)) continue;
    try {
      var f = await ent.getFile(),
        r = await rpParse(ent.name, await f.text());
      if (r) {
        out[r.cm] = r;
        n++;
      }
    } catch (e) {
      console.log('race', ent.name, e);
    }
  }
  RACES = out;
  RP.n = n;
  try {
    localStorage.setItem('oishi-races', JSON.stringify(out));
  } catch (e) {}
}
async function rpConnect(pick) {
  try {
    if (pick) {
      RP.dir = await showDirectoryPicker({ id: 'oishi-races', mode: 'read' });
      await idb.set('raceDir', RP.dir);
    } else {
      RP.dir = RP.dir || (await idb.get('raceDir'));
      if (!RP.dir) return;
      var p = await RP.dir.queryPermission({ mode: 'read' });
      if (p != 'granted') {
        if (pick !== 're') {
          RP.need = 1;
          rpBar();
          return;
        }
        p = await RP.dir.requestPermission({ mode: 'read' });
        if (p != 'granted') return;
      }
      RP.need = 0;
    }
    await rpLoadDir(RP.dir);
    RP.err = '';
  } catch (e) {
    RP.err = String(e.message || e);
  }
  rpBar();
  if (typeof M != 'undefined' && M) {
    renderHof();
    renderJourney();
    renderRecap();
  }
}
function rpBar() {
  var el = $('rpBar');
  if (!el) return;
  var has = Object.keys(RACES).length;
  el.innerHTML =
    '<div class="rpbar"><svg class="ni"><use href="#i-rosette"/></svg><span>' +
    (has
      ? RT('Đã có replay của {n} kỳ CM (thư mục Saved races)', { n: has })
      : RT('Kết nối thư mục replay để xem khoảnh khắc từng trận CM')) +
    '</span>' +
    (RP.need ? '<button id="rpRe">' + RT('Cho phép đọc lại thư mục') + '</button>' : '') +
    ('showDirectoryPicker' in window
      ? '<button id="rpPick">' +
        (has ? RT('Đọc lại / đổi thư mục') : RT('Chọn thư mục Champions meeting')) +
        '</button>'
      : '<span class="mute">' + RT('Cần Chrome hoặc Edge') + '</span>') +
    (RP.err ? '<span class="mute">' + esc(RP.err) + '</span>' : '') +
    '</div>';
}
async function rpSkills() {
  if (SKN) return SKN;
  try {
    SKN = JSON.parse(localStorage.getItem('oishi-skn') || 'null');
  } catch (e) {}
  if (SKN) return SKN;
  try {
    var mf = await fetch('https://gametora.com/data/manifests/umamusume.json').then(function (r) {
      return r.json();
    });
    var j = await fetch('https://gametora.com/data/umamusume/skills.' + mf['skills'] + '.json').then(function (r) {
      return r.json();
    });
    SKN = {};
    j.forEach(function (s) {
      SKN[s.id] = [s.name_en || s.enname || '', s.iconid || 0, s.rarity || 1];
    });
    try {
      localStorage.setItem('oishi-skn', JSON.stringify(SKN));
    } catch (e) {}
  } catch (e) {
    SKN = {};
  }
  return SKN;
}
var RPLAY = { raf: 0, t: 0, playing: false };
function rpMoment(c) {
  var R = RACES[c.id];
  if (!R) return '';
  var H = R.horses.slice().sort(function (a, b) {
      return a.fo - b.fo;
    }),
    win = H[0],
    my = H.filter(function (h) {
      return h.mine;
    })[0];
  var fr = R.fr,
    lead = function (ds) {
      var b = 0;
      for (var i = 1; i < ds.length; i++) if (ds[i] > ds[b]) b = i;
      return b;
    };
  var took = null;
  for (var k = fr.length - 1; k > 0; k--) {
    if (lead(fr[k][1]) != win.i) break;
    took = k;
  }
  var won = my && my.fo == 0,
    gnd = R.ground == 2 ? 'Dirt' : 'Turf';
  var pos = function (k, idx) {
    var ds = fr[k][1],
      v = ds[idx];
    return (
      1 +
      ds.filter(function (x) {
        return x > v;
      }).length
    );
  };
  var kEnd = 0;
  for (var q = 0; q < fr.length; q++)
    if (fr[q][1][my ? my.i : win.i] >= R.end) {
      kEnd = q;
      break;
    }
  var mom = [];
  if (took != null)
    mom.push([
      'flag',
      RT('{n} vượt lên dẫn đầu khi còn {m} m', {
        n: esc(win.name),
        m: Math.max(0, Math.round(R.dist - fr[took][1][win.i])),
      }) + (win.mine ? ' <b class="me">' + RT('Bạn') + '</b>' : ''),
    ]);
  if (my) {
    if (my.lsd > 0)
      mom.push([
        'bolt',
        RT('{n} bắt đầu nước rút cuối ở mét {d} (còn {m} m)', {
          n: esc(my.name),
          d: Math.round(my.lsd),
          m: Math.round(R.dist - my.lsd),
        }),
      ]);
    if (kEnd) {
      var p0 = pos(kEnd, my.i),
        p1 = my.fo + 1;
      if (p0 > p1)
        mom.push([
          'up',
          RT('Từ hạng {a} lên hạng {b} trong chặng cuối', {
            a: LANG == 'vi' ? p0 : ordn(p0),
            b: LANG == 'vi' ? p1 : ordn(p1),
          }),
        ]);
    }
    var nxt = H[my.fo + 1],
      gap = won ? (nxt ? nxt.t - my.t : 0) : my.t - win.t;
    mom.push([
      won ? 'crown' : 'clock',
      won
        ? RT('Về nhất, hơn hạng 2 {s} giây', { s: gap.toFixed(2) })
        : RT('Kém người thắng {s} giây', { s: gap.toFixed(2) }),
    ]);
  }
  var podium = [H[1], H[0], H[2]]
    .filter(Boolean)
    .map(function (h) {
      return (
        '<div class="pd p' +
        (h.fo + 1) +
        (h.mine ? ' me' : '') +
        '">' +
        cardImg(h.card) +
        '<b>' +
        esc(h.name) +
        '</b><small>' +
        h.t.toFixed(2) +
        's' +
        (h.fo ? ' · +' + (h.t - win.t).toFixed(2) : '') +
        '</small>' +
        (h.mine ? '<em>' + RT('Bạn') + '</em>' : '') +
        '<div class="blk">' +
        (h.fo + 1) +
        '</div></div>'
      );
    })
    .join('');
  var rows = H.map(function (h) {
    return (
      '<tr class="' +
      (h.mine ? 'me' : '') +
      '"><td class="c"><b>' +
      (h.fo + 1) +
      '</b></td><td>' +
      cardImg(
        h.card,
        '',
        ' style="width:26px;height:26px;border-radius:6px;object-fit:cover;object-position:top;vertical-align:middle;margin-right:6px"',
      ) +
      esc(h.name) +
      (h.mine ? ' <span class="own me">' + RT('Bạn') + '</span>' : '') +
      '</td><td class="r num">' +
      h.t.toFixed(2) +
      '</td><td class="r mute">' +
      (h.fo ? '+' + (h.t - win.t).toFixed(2) : '—') +
      '</td></tr>'
    );
  }).join('');
  return (
    '<div class="moment"><div class="mh"><span class="mt">' +
    (won ? RT('Khoảnh khắc chiến thắng') : RT('Trận chung kết')) +
    '</span><span class="mute">' +
    R.dist +
    'm · ' +
    gnd +
    ' · ' +
    esc(R.cond || '') +
    ' · ' +
    esc(R.weather || '') +
    '</span></div>' +
    '<div class="podium">' +
    podium +
    '</div>' +
    '<div class="rp" data-cm="' +
    c.id +
    '"><div class="rpc"><button class="rpb" data-act="play">▶</button><input type="range" min="0" max="1000" value="1000" class="rps"><span class="rpt num"></span></div><svg class="rpsvg" viewBox="0 0 1000 ' +
    (H.length * 26 + 30) +
    '"></svg></div>' +
    rpChartHtml(R, c.id) +
    '<ul class="mom">' +
    mom
      .map(function (m) {
        return '<li class="i-' + m[0] + '">' + m[1] + '</li>';
      })
      .join('') +
    '</ul>' +
    '<div class="rpsk" data-cm="' +
    c.id +
    '"></div>' +
    '<details class="rpres"><summary>' +
    RT('Bảng kết quả đầy đủ') +
    '</summary><table class="tb"><tbody>' +
    rows +
    '</tbody></table></details></div>'
  );
}
function rpDraw(box, t) {
  var R = RACES[box.dataset.cm];
  if (!R) return;
  var fr = R.fr,
    T1 = fr[fr.length - 1][0];
  t = Math.max(0, Math.min(T1, t));
  var k = 0;
  while (k < fr.length - 2 && fr[k + 1][0] <= t) k++;
  var a = fr[k],
    b = fr[k + 1] || a,
    w = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
  var H = R.horses.slice().sort(function (x, y) {
      return x.fo - y.fo;
    }),
    X = function (d) {
      return 170 + Math.min(1, d / R.dist) * 800;
    };
  var s =
    '<line x1="' +
    X(R.end) +
    '" y1="8" x2="' +
    X(R.end) +
    '" y2="' +
    (H.length * 26 + 22) +
    '" class="ph"/><line x1="' +
    X(R.dist) +
    '" y1="4" x2="' +
    X(R.dist) +
    '" y2="' +
    (H.length * 26 + 26) +
    '" class="fin"/>';
  H.forEach(function (h, r) {
    var d = a[1][h.i] + (b[1][h.i] - a[1][h.i]) * w,
      y = 20 + r * 26;
    s +=
      '<line x1="170" y1="' +
      y +
      '" x2="970" y2="' +
      y +
      '" class="ln"/><g class="hz' +
      (h.mine ? ' me' : '') +
      (h.fo == 0 ? ' w' : '') +
      '" transform="translate(' +
      X(d).toFixed(1) +
      ',' +
      y +
      ')"><circle r="10"/><text y="4" text-anchor="middle">' +
      h.post +
      '</text></g><text x="156" y="' +
      (y + 4) +
      '" text-anchor="end" class="nm' +
      (h.mine ? ' me' : '') +
      '">' +
      esc(h.name.length > 18 ? h.name.slice(0, 17) + '…' : h.name) +
      ' · ' +
      (h.fo + 1) +
      '</text>';
  });
  box.querySelector('.rpsvg').innerHTML = s;
  box.querySelector('.rpt').textContent = (t * (H[H.length - 1].t / T1)).toFixed(1) + 's';
  box.querySelector('.rps').value = Math.round((t / T1) * 1000);
}
function rpInit() {
  var box = document.querySelector('#hof .rp');
  if (!box) return;
  cancelAnimationFrame(RPLAY.raf);
  RPLAY.playing = false;
  var R = RACES[box.dataset.cm],
    T1 = R.fr[R.fr.length - 1][0];
  rpDraw(box, T1);
  var btn = box.querySelector('.rpb'),
    sl = box.querySelector('.rps');
  function stop() {
    RPLAY.playing = false;
    btn.textContent = '▶';
    cancelAnimationFrame(RPLAY.raf);
  }
  btn.onclick = function () {
    if (RPLAY.playing) return stop();
    var t0 = (+sl.value / 1000) * T1;
    if (t0 >= T1 - 0.1) t0 = 0;
    var st = performance.now();
    RPLAY.playing = true;
    btn.textContent = '❚❚';
    (function tick(now) {
      var t = t0 + ((now - st) / 1000) * 4;
      rpDraw(box, t);
      if (t >= T1) return stop();
      RPLAY.raf = requestAnimationFrame(tick);
    })(st);
  };
  sl.oninput = function () {
    stop();
    rpDraw(box, (+sl.value / 1000) * T1);
  };
  var sk = document.querySelector('#hof .rpsk');
  if (sk)
    rpSkills().then(function (N) {
      var my = R.horses
        .filter(function (h) {
          return h.mine;
        })
        .sort(function (a, b) {
          return a.fo - b.fo;
        })[0];
      if (!my) return;
      var ev = R.ev.filter(function (e) {
        return e[1] == my.i;
      });
      if (!ev.length) return;
      sk.innerHTML =
        '<div class="k">' +
        RT('Kỹ năng {n} kích hoạt trong trận', { n: esc(my.name) }) +
        '</div><div class="sks">' +
        ev
          .map(function (e) {
            var id = e[2],
              inh = 0,
              n = N[id];
            if (!n && id >= 900000 && N[id - 800000]) {
              n = N[id - 800000];
              inh = 1;
            }
            n = n || ['#' + id, 0, 1];
            return (
              '<div class="sk r' +
              (inh ? 1 : n[2]) +
              '" title="' +
              esc(n[0]) +
              ' · ' +
              e[0].toFixed(1) +
              's">' +
              (n[1]
                ? '<img src="' + GTI + 'skill_icons/utx_ico_skill_' + n[1] + '.png" alt="" onerror="this.remove()">'
                : '') +
              '<span class="skn"><span>' +
              esc(n[0]) +
              '</span>' +
              (inh
                ? '<em>' + RT('Unique kế thừa') + '</em>'
                : n[2] >= 3
                  ? '<em>' + RT('Unique') + '</em>'
                  : n[2] == 2
                    ? '<em>' + RT('Kỹ năng vàng') + '</em>'
                    : '') +
              '</span><span class="skt">' +
              e[0].toFixed(1) +
              's</span></div>'
            );
          })
          .join('') +
        '</div>';
    });
}
/* ===== Race chart (Hakuraku-style): speed + HP over distance, phases, skills, rushed, duels ===== */
var RCH = {};
function rpAt(R, t) {
  var fr = R.fr,
    k = 0;
  while (k < fr.length - 2 && fr[k + 1][0] <= t) k++;
  return k;
}
function rpDistAt(R, h, t) {
  var fr = R.fr,
    k = rpAt(R, t),
    a = fr[k],
    b = fr[k + 1] || a,
    w = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
  return a[1][h] + (b[1][h] - a[1][h]) * Math.max(0, Math.min(1, w));
}
function rpChartHtml(R, cm) {
  if (!R.v2)
    return (
      '<div class="rch-old">' +
      X(
        'Reload the replay folder once to see the speed and stamina chart.',
        'Đọc lại thư mục replay một lần để xem biểu đồ tốc độ và thể lực.',
      ) +
      '</div>'
    );
  var H = R.horses.slice().sort(function (a, b) {
    return a.fo - b.fo;
  });
  var my = H.filter(function (h) {
      return h.mine;
    }),
    sel = RCH[cm] != null ? RCH[cm] : (my[0] || H[0]).i;
  var chips = H.map(function (h) {
    return (
      '<button data-h="' +
      h.i +
      '" class="' +
      (h.i == sel ? 'on' : '') +
      (h.mine ? ' me' : '') +
      '"><b>' +
      (h.fo + 1) +
      '</b>' +
      esc(h.name) +
      '</button>'
    );
  }).join('');
  return (
    '<div class="rch" data-cm="' +
    cm +
    '"><div class="rchh"><span class="k">' +
    X('Race chart', 'Biểu đồ cuộc đua') +
    '</span><div class="rchc">' +
    chips +
    '</div></div><div class="rchb"></div></div>'
  );
}
function rpChartDraw(box) {
  var cm = box.dataset.cm,
    R = RACES[cm];
  if (!R || !R.v2) return;
  var H = R.horses.slice().sort(function (a, b) {
      return a.fo - b.fo;
    }),
    my = H.filter(function (h) {
      return h.mine;
    });
  var hi = RCH[cm] != null ? RCH[cm] : (my[0] || H[0]).i,
    h = R.horses.filter(function (x) {
      return x.i == hi;
    })[0];
  var D = R.dist,
    W = 1000,
    L = 52,
    Rr = 16,
    PW = W - L - Rr,
    xs = function (d) {
      return L + Math.max(0, Math.min(1, d / D)) * PW;
    };
  var fr = R.fr,
    pts = fr
      .map(function (f) {
        return [f[1][hi], f[2][hi], f[3][hi], f[4][hi], f[0]];
      })
      .filter(function (p, i, a) {
        return i == 0 || p[0] > a[i - 1][0] - 0.01;
      });
  var spMax = Math.max.apply(
      null,
      pts.map(function (p) {
        return p[1];
      }),
    ),
    spMin = Math.min.apply(
      null,
      pts
        .filter(function (p) {
          return p[0] > D * 0.05;
        })
        .map(function (p) {
          return p[1];
        }),
    );
  spMin = Math.floor(spMin - 0.5);
  spMax = Math.ceil(spMax + 0.3);
  var hpMax = Math.max(1, pts[0][2]);
  var N = SKN || {},
    sk = R.ev
      .filter(function (e) {
        return e[1] == hi;
      })
      .map(function (e) {
        var id = e[2],
          n = N[id],
          inh = 0;
        if (!n && id >= 900000 && N[id - 800000]) {
          n = N[id - 800000];
          inh = 1;
        }
        n = n || ['#' + id, 0, 1];
        return { d: rpDistAt(R, hi, e[0]), t: e[0], n: n[0], ic: n[1], r: inh ? 1 : n[2] };
      });
  var gate = (R.ev0 || []).filter(function (e) {
    return e[1] == hi;
  }).length;
  // skill label rows (greedy, no overlap)
  var rows = [],
    TOP = 8,
    RH = 22;
  sk.sort(function (a, b) {
    return a.d - b.d;
  }).forEach(function (s) {
    var x = xs(s.d),
      wd = Math.min(220, 26 + Math.min(30, s.n.length) * 6.6),
      bx = Math.min(x, W - wd - 2);
    for (var r = 0; ; r++) {
      if (!rows[r] || rows[r] < bx) {
        rows[r] = bx + wd + 6;
        s.row = r;
        s.x = x;
        s.bx = bx;
        s.w = wd;
        break;
      }
    }
  });
  var nRows = Math.max(1, rows.length),
    trackY = TOP + nRows * RH + 8,
    trackH = 26,
    spY = trackY + trackH + 22,
    spH = 150,
    hpY = spY + spH + 30,
    hpH = 90,
    Ht = hpY + hpH + 26;
  var ph = [
    [0, R.mid, X('Early', 'Đầu')],
    [R.mid, R.end, X('Middle', 'Giữa')],
    [R.end, R.last, X('Late', 'Cuối')],
    [R.last, D, X('Last leg', 'Nước rút')],
  ];
  var s = '';
  ph.forEach(function (p, i) {
    s +=
      '<rect class="phb p' +
      i +
      '" x="' +
      xs(p[0]) +
      '" y="' +
      trackY +
      '" width="' +
      (xs(p[1]) - xs(p[0])) +
      '" height="' +
      trackH +
      '"/><text class="phl" x="' +
      (xs(p[0]) + 6) +
      '" y="' +
      (trackY + 17) +
      '">' +
      p[2] +
      '</text>';
    s += '<line class="phv" x1="' + xs(p[0]) + '" x2="' + xs(p[0]) + '" y1="' + trackY + '" y2="' + (hpY + hpH) + '"/>';
  });
  // rushed spans
  var ru = [],
    st = null;
  pts.forEach(function (p) {
    if (p[3] > 0 && st == null) st = p[0];
    if (!(p[3] > 0) && st != null) {
      ru.push([st, p[0]]);
      st = null;
    }
  });
  if (st != null) ru.push([st, D]);
  ru.forEach(function (r) {
    s +=
      '<rect class="rush" x="' +
      xs(r[0]) +
      '" y="' +
      (trackY + trackH - 6) +
      '" width="' +
      Math.max(3, xs(r[1]) - xs(r[0])) +
      '" height="6"><title>' +
      X('Rushed', 'Bị kích động (kakari)') +
      '</title></rect>';
  });
  // duel
  (R.ev2 || [])
    .filter(function (e) {
      return e[2] == hi && e[1] == 5;
    })
    .forEach(function (e) {
      var x = xs(rpDistAt(R, hi, e[0]));
      s +=
        '<path class="duel" d="M' +
        x +
        ' ' +
        (trackY - 2) +
        'l5 -8h-10z"><title>' +
        X('Duel (追い比べ)', 'Đấu tay đôi (追い比べ)') +
        '</title></path>';
    });
  // spurt
  if (h.lsd > 0) {
    var xl = xs(h.lsd);
    s +=
      '<line class="spl" x1="' +
      xl +
      '" x2="' +
      xl +
      '" y1="' +
      trackY +
      '" y2="' +
      (hpY + hpH) +
      '"/><text class="spt" x="' +
      (xl + 4) +
      '" y="' +
      (spY - 6) +
      '">' +
      X('Spurt ' + Math.round(h.lsd) + ' m', 'Nước rút ' + Math.round(h.lsd) + ' m') +
      '</text>';
  }
  // skills
  sk.forEach(function (k) {
    var y = TOP + k.row * RH;
    s +=
      '<line class="skv r' +
      k.r +
      '" x1="' +
      k.x +
      '" x2="' +
      k.x +
      '" y1="' +
      (y + 18) +
      '" y2="' +
      (trackY + trackH) +
      '"/><g class="skb r' +
      k.r +
      '"><rect x="' +
      k.bx +
      '" y="' +
      y +
      '" width="' +
      k.w +
      '" height="18" rx="9"/>' +
      (k.ic
        ? '<image href="' +
          GTI +
          'skill_icons/utx_ico_skill_' +
          k.ic +
          '.png" x="' +
          (k.bx + 2) +
          '" y="' +
          (y + 1) +
          '" width="16" height="16"/>'
        : '') +
      '<text x="' +
      (k.bx + 21) +
      '" y="' +
      (y + 13) +
      '">' +
      esc(k.n.length > 30 ? k.n.slice(0, 29) + '…' : k.n) +
      '</text><title>' +
      esc(k.n) +
      ' · ' +
      Math.round(k.d) +
      ' m · ' +
      k.t.toFixed(1) +
      's</title></g>';
  });
  // axes + lines
  var ys = function (v) {
      return spY + spH - ((v - spMin) / (spMax - spMin)) * spH;
    },
    yh = function (v) {
      return hpY + hpH - (v / hpMax) * hpH;
    };
  [spMin, (spMin + spMax) / 2, spMax].forEach(function (v) {
    s +=
      '<line class="gr" x1="' +
      L +
      '" x2="' +
      (W - Rr) +
      '" y1="' +
      ys(v) +
      '" y2="' +
      ys(v) +
      '"/><text class="ax" x="' +
      (L - 6) +
      '" y="' +
      (ys(v) + 4) +
      '" text-anchor="end">' +
      v.toFixed(1) +
      '</text>';
  });
  [0, hpMax].forEach(function (v) {
    s +=
      '<line class="gr" x1="' +
      L +
      '" x2="' +
      (W - Rr) +
      '" y1="' +
      yh(v) +
      '" y2="' +
      yh(v) +
      '"/><text class="ax" x="' +
      (L - 6) +
      '" y="' +
      (yh(v) + 4) +
      '" text-anchor="end">' +
      Math.round(v) +
      '</text>';
  });
  s +=
    '<text class="cap" x="' +
    L +
    '" y="' +
    (spY - 6) +
    '">' +
    X('Speed (m/s)', 'Tốc độ (m/s)') +
    '</text><text class="cap" x="' +
    L +
    '" y="' +
    (hpY - 8) +
    '">' +
    X('Stamina (HP)', 'Thể lực (HP)') +
    '</text>';
  s +=
    '<path class="lsp" d="' +
    pts
      .map(function (p, i) {
        return (i ? 'L' : 'M') + xs(p[0]).toFixed(1) + ' ' + ys(Math.max(spMin, p[1])).toFixed(1);
      })
      .join('') +
    '"/>';
  s +=
    '<path class="lhp" d="' +
    pts
      .map(function (p, i) {
        return (i ? 'L' : 'M') + xs(p[0]).toFixed(1) + ' ' + yh(p[2]).toFixed(1);
      })
      .join('') +
    '"/>';
  var z = pts.filter(function (p) {
    return p[2] <= 0 && p[0] < D - 1;
  })[0];
  if (z)
    s +=
      '<circle class="hp0" cx="' +
      xs(z[0]) +
      '" cy="' +
      yh(0) +
      '" r="5"><title>' +
      X('Out of stamina at ' + Math.round(z[0]) + ' m', 'Hết thể lực ở mét ' + Math.round(z[0])) +
      '</title></circle>';
  [0, D / 4, D / 2, (D * 3) / 4, D].forEach(function (d) {
    s += '<text class="ax" x="' + xs(d) + '" y="' + (Ht - 6) + '" text-anchor="middle">' + Math.round(d) + ' m</text>';
  });
  s +=
    '<line class="xh" x1="0" x2="0" y1="' +
    trackY +
    '" y2="' +
    (hpY + hpH) +
    '" style="display:none"/><rect class="hit" x="' +
    L +
    '" y="' +
    trackY +
    '" width="' +
    PW +
    '" height="' +
    (hpY + hpH - trackY) +
    '"/>';
  var summ =
    '<div class="rchs"><span>' +
    X('Skills', 'Kỹ năng') +
    ' <b>' +
    sk.length +
    '</b>' +
    (gate ? ' <small>+' + gate + X(' at the gate', ' lúc xuất phát') + '</small>' : '') +
    '</span><span>' +
    X('Top speed', 'Tốc độ cao nhất') +
    ' <b>' +
    spMax.toFixed(1) +
    '</b> m/s</span><span>' +
    (z
      ? X('Out of stamina at ', 'Hết thể lực ở mét ') + '<b>' + Math.round(z[0]) + ' m</b>'
      : X('Stamina left at the finish', 'Còn thể lực khi về đích') +
        ' <b>' +
        Math.round(pts[pts.length - 1][2]) +
        '</b>') +
    '</span>' +
    (ru.length ? '<span class="w">' + X('Rushed ', 'Kakari ') + '<b>' + ru.length + '×</b></span>' : '') +
    '</div>';
  box.querySelector('.rchb').innerHTML =
    summ +
    '<div class="rchw"><svg class="rchsvg" viewBox="0 0 ' +
    W +
    ' ' +
    Ht +
    '">' +
    s +
    '</svg><div class="rtip" hidden></div></div>';
  var svg = box.querySelector('.rchsvg'),
    tip = box.querySelector('.rtip'),
    xh = svg.querySelector('.xh');
  svg.querySelector('.hit').addEventListener('mousemove', function (ev) {
    var r = svg.getBoundingClientRect(),
      x = ((ev.clientX - r.left) / r.width) * W,
      d = ((x - L) / PW) * D,
      p = pts.reduce(function (a, b) {
        return Math.abs(b[0] - d) < Math.abs(a[0] - d) ? b : a;
      });
    var k = fr.findIndex(function (f) {
        return f[0] == p[4];
      }),
      rk =
        k < 0
          ? ''
          : 1 +
            fr[k][1].filter(function (v) {
              return v > fr[k][1][hi];
            }).length;
    xh.setAttribute('x1', xs(p[0]));
    xh.setAttribute('x2', xs(p[0]));
    xh.style.display = '';
    tip.hidden = false;
    tip.innerHTML =
      '<b>' +
      Math.round(p[0]) +
      ' m</b> · ' +
      p[4].toFixed(1) +
      's<br>' +
      X('Speed', 'Tốc độ') +
      ' ' +
      p[1].toFixed(2) +
      ' m/s<br>HP ' +
      Math.round(p[2]) +
      (rk ? '<br>' + X('Position ', 'Vị trí ') + ordn(rk) : '');
    var px = (xs(p[0]) / W) * r.width;
    tip.style.left = Math.min(r.width - 150, Math.max(0, px + 12)) + 'px';
  });
  svg.querySelector('.hit').addEventListener('mouseleave', function () {
    tip.hidden = true;
    xh.style.display = 'none';
  });
}
function rpChartInit() {
  var box = document.querySelector('#hof .rch');
  if (!box) return;
  box.querySelector('.rchc').onclick = function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    RCH[box.dataset.cm] = +b.dataset.h;
    [].forEach.call(this.children, function (x) {
      x.classList.toggle('on', x === b);
    });
    rpChartDraw(box);
  };
  rpChartDraw(box);
  if (!SKN)
    rpSkills().then(function () {
      rpChartDraw(box);
    });
}
/* ===== Finals analysis across all loaded CM replays ===== */
var RSTY = {
  1: ['Front Runner', 'Chạy đầu'],
  2: ['Pace Chaser', 'Bám đầu'],
  3: ['Late Surger', 'Bứt tốc cuối'],
  4: ['End Closer', 'Rượt cuối'],
};
function rpRunStats(R, h) {
  var o = { oos: null, rush: 0 };
  if (!R.v2) return o;
  var prev = 0;
  R.fr.forEach(function (f) {
    var d = f[1][h.i];
    if (o.oos == null && f[3][h.i] <= 0 && d < R.dist - 1 && d > 0) o.oos = d;
    if (f[4][h.i] > 0 && !prev) o.rush++;
    prev = f[4][h.i] > 0;
  });
  return o;
}
function renderCmAn() {
  var el = $('cman');
  if (!el) return;
  var ids = Object.keys(RACES)
    .map(Number)
    .sort(function (a, b) {
      return a - b;
    });
  if (!ids.length) {
    el.innerHTML =
      '<p class="mut">' +
      X('No replays connected.', 'Chưa kết nối replay.') +
      '</p>';
    $('anSum').textContent = '';
    return;
  }
  var rows = [],
    sty = {},
    uma = {};
  ids.forEach(function (id) {
    var R = RACES[id],
      H = R.horses.slice().sort(function (a, b) {
        return a.fo - b.fo;
      }),
      win = H[0],
      mine = H.filter(function (h) {
        return h.mine;
      });
    if (!mine.length) return;
    var best = mine[0],
      cmr =
        M.CMS.filter(function (c) {
          return c.id == id;
        })[0] || {};
    mine.forEach(function (h) {
      var st = rpRunStats(R, h),
        k = h.rs || 0,
        u = h.name;
      var a = (sty[k] = sty[k] || { n: 0, w: 0, p: 0, f: 0, sp: 0, spn: 0, oos: 0 });
      a.n++;
      if (h.fo == 0) a.w++;
      if (h.fo < 3) a.p++;
      a.f += h.fo + 1;
      if (h.lsd > 0) {
        a.sp += R.dist - h.lsd;
        a.spn++;
      }
      if (st.oos != null) a.oos++;
      var b = (uma[u] = uma[u] || { n: 0, w: 0, f: 0, best: 99, card: h.card, rs: {} });
      b.n++;
      if (h.fo == 0) b.w++;
      b.f += h.fo + 1;
      b.best = Math.min(b.best, h.fo + 1);
      b.rs[k] = 1;
      h._st = st;
    });
    rows.push({
      id: id,
      cup: cmr.cup || '',
      R: R,
      best: best,
      mine: mine,
      gap: best.fo == 0 ? 0 : best.t - win.t,
      win: win,
    });
  });
  var wins = rows.filter(function (r) {
      return r.best.fo == 0;
    }).length,
    avgBest =
      rows.reduce(function (s, r) {
        return s + r.best.fo + 1;
      }, 0) / rows.length,
    lost = rows.filter(function (r) {
      return r.gap > 0;
    }),
    avgGap = lost.length
      ? lost.reduce(function (s, r) {
          return s + r.gap;
        }, 0) / lost.length
      : 0;
  $('anSum').textContent = X(rows.length + ' finals from replays', rows.length + ' trận chung kết từ replay');
  var strip =
    '<div class="anst"><div><small>' +
    X('Finals won', 'Số trận thắng') +
    '</small><b>' +
    wins +
    ' / ' +
    rows.length +
    '</b></div><div><small>' +
    X('Your best Uma finished, on average', 'Uma tốt nhất của bạn về trung bình') +
    '</small><b>' +
    avgBest.toFixed(1) +
    '</b></div><div><small>' +
    X('Behind the winner when you lost', 'Kém người thắng khi thua') +
    '</small><b>' +
    avgGap.toFixed(2) +
    ' s</b></div></div>';
  // gap chart (one series, one axis)
  var W = 1000,
    Hh = 170,
    L = 40,
    B = 28,
    T = 14,
    mx = Math.max(
      0.5,
      Math.max.apply(
        null,
        rows.map(function (r) {
          return r.gap;
        }),
      ),
    ),
    bw = (W - L - 10) / rows.length;
  var g = '';
  [0, mx / 2, mx].forEach(function (v) {
    var y = T + (Hh - T - B) * (1 - v / mx);
    g +=
      '<line class="gr" x1="' +
      L +
      '" x2="' +
      (W - 10) +
      '" y1="' +
      y +
      '" y2="' +
      y +
      '"/><text class="ax" x="' +
      (L - 6) +
      '" y="' +
      (y + 4) +
      '" text-anchor="end">' +
      v.toFixed(1) +
      '</text>';
  });
  rows.forEach(function (r, i) {
    var x = L + i * bw + bw * 0.2,
      w = bw * 0.6,
      y0 = T + (Hh - T - B),
      hgt = ((Hh - T - B) * r.gap) / mx;
    g +=
      r.gap > 0
        ? '<rect class="gb" x="' +
          x +
          '" y="' +
          (y0 - hgt) +
          '" width="' +
          w +
          '" height="' +
          Math.max(2, hgt) +
          '" rx="4"><title>CM ' +
          r.id +
          ' · ' +
          esc(r.best.name) +
          ' ' +
          ordn(r.best.fo + 1) +
          ' · +' +
          r.gap.toFixed(2) +
          ' s</title></rect>'
        : '<circle class="gw" cx="' +
          (x + w / 2) +
          '" cy="' +
          (y0 - 8) +
          '" r="7"><title>CM ' +
          r.id +
          ' · ' +
          esc(r.best.name) +
          ' ' +
          X('won', 'thắng') +
          '</title></circle><text class="gwt" x="' +
          (x + w / 2) +
          '" y="' +
          (y0 - 20) +
          '" text-anchor="middle">' +
          X('Win', 'Thắng') +
          '</text>';
    g += '<text class="ax" x="' + (x + w / 2) + '" y="' + (Hh - 8) + '" text-anchor="middle">CM ' + r.id + '</text>';
  });
  var chart =
    '<div class="ank">' +
    X('Seconds behind the winner, best Uma per final', 'Số giây kém người thắng, Uma tốt nhất mỗi trận') +
    '</div><div class="anw"><svg class="ansvg" viewBox="0 0 ' +
    W +
    ' ' +
    Hh +
    '">' +
    g +
    '</svg></div>';
  var st =
    '<div><div class="ank">' +
    X('By running style (all 3 of your Umas in each final)', 'Theo chiến thuật (cả 3 Uma của bạn mỗi trận)') +
    '</div><div class="tw"><table class="ant"><thead><tr><th>' +
    X('Style', 'Chiến thuật') +
    '</th><th class="r">' +
    X('Runs', 'Lượt chạy') +
    '</th><th class="r">' +
    X('Wins', 'Thắng') +
    '</th><th class="r">' +
    X('Top 3', 'Top 3') +
    '</th><th class="r">' +
    X('Avg finish', 'Hạng TB') +
    '</th><th class="r hm">' +
    X('Spurt (m to go)', 'Nước rút (còn m)') +
    '</th><th class="r hm">' +
    X('Out of stamina', 'Hết thể lực') +
    '</th></tr></thead><tbody>' +
    [1, 2, 3, 4]
      .filter(function (k) {
        return sty[k];
      })
      .map(function (k) {
        var a = sty[k];
        return (
          '<tr><td><span class="rsd s' +
          k +
          '"></span>' +
          X(RSTY[k][0], RSTY[k][1]) +
          '</td><td class="r num">' +
          a.n +
          '</td><td class="r num">' +
          a.w +
          '</td><td class="r num">' +
          a.p +
          '</td><td class="r num"><b>' +
          (a.f / a.n).toFixed(1) +
          '</b></td><td class="r num hm">' +
          (a.spn ? Math.round(a.sp / a.spn) : '—') +
          '</td><td class="r num hm">' +
          a.oos +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  var um = Object.keys(uma).sort(function (a, b) {
    return uma[b].n - uma[a].n || uma[a].f / uma[a].n - uma[b].f / uma[b].n;
  });
  var ut =
    '<div><div class="ank">' +
    X('By Umamusume', 'Theo Uma') +
    '</div><div class="tw"><table class="ant"><thead><tr><th>Uma</th><th class="r">' +
    X('Finals', 'Số trận') +
    '</th><th class="r">' +
    X('Wins', 'Thắng') +
    '</th><th class="r">' +
    X('Avg finish', 'Hạng TB') +
    '</th><th class="r">' +
    X('Best', 'Tốt nhất') +
    '</th></tr></thead><tbody>' +
    um
      .map(function (u) {
        var b = uma[u];
        return (
          '<tr><td>' +
          esc(u) +
          ' <small class="mut">' +
          Object.keys(b.rs)
            .map(function (k) {
              return RSTY[k] ? X(RSTY[k][0], RSTY[k][1]) : '';
            })
            .join(', ') +
          '</small></td><td class="r num">' +
          b.n +
          '</td><td class="r num">' +
          b.w +
          '</td><td class="r num"><b>' +
          (b.f / b.n).toFixed(1) +
          '</b></td><td class="r num">' +
          ordn(b.best) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  var per =
    '<div class="ank">' +
    X('Each final', 'Từng trận') +
    '</div><div class="tw"><table class="ant per"><thead><tr><th>CM</th><th>' +
    X('Your Umas (finish)', 'Uma của bạn (hạng)') +
    '</th><th class="r">' +
    X('Gap', 'Kém') +
    '</th><th class="hm">' +
    X('Notes', 'Ghi chú') +
    '</th></tr></thead><tbody>' +
    rows
      .slice()
      .reverse()
      .map(function (r) {
        var notes = [];
        r.mine.forEach(function (h) {
          if (h._st.oos != null)
            notes.push(
              esc(h.name) +
                X(' ran out of stamina at ', ' hết thể lực ở mét ') +
                Math.round(h._st.oos) +
                (LANG == 'vi' ? '' : ' m'),
            );
          if (h._st.rush) notes.push(esc(h.name) + X(' rushed', ' bị kakari'));
        });
        return (
          '<tr data-cm="' +
          r.id +
          '"><td><b>CM ' +
          r.id +
          '</b><br><small class="mut">' +
          esc(r.cup) +
          '</small></td><td>' +
          r.mine
            .map(function (h) {
              return (
                '<span class="anu' +
                (h.fo == 0 ? ' w' : '') +
                '"><span class="rsd s' +
                h.rs +
                '"></span>' +
                esc(h.name) +
                ' <b>' +
                ordn(h.fo + 1) +
                '</b></span>'
              );
            })
            .join('') +
          '</td><td class="r num">' +
          (r.gap > 0 ? '+' + r.gap.toFixed(2) + ' s' : '<b class="wn">' + X('Won', 'Thắng') + '</b>') +
          '</td><td class="hm"><small>' +
          (notes.join(' · ') || '—') +
          '</small></td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>';
  el.innerHTML = strip + chart + '<div class="ang">' + st + ut + '</div>' + per;
}
