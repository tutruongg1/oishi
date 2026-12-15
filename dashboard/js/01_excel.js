/* Dựng mô hình dữ liệu M từ du_lieu JSON: banner, pull, số dư carat, CM, bộ sưu tập.
   Tên file giữ nguyên vì trang điện thoại đóng gói theo tên. Cũng chứa hàm định dạng dùng chung:
   esc, N (số), dd/dm/dmy (ngày dạng số seri), T (dịch). */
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
/* ===== Nguồn dữ liệu: du_lieu JSON =====
   Danh mục game dựng từ du_lieu\calculator-data.json + GameTora (15_catalog.js); bảng nhập (Cài đặt, Hằng số, Uma,
   kế hoạch pull...) lấy từ bản nền du_lieu\oishi_nen.json; mọi thay đổi sau đó đi qua Log (thắng bản nền). */
var NEN_TABLES = ['nhConstant', 'nhSetting', 'nhBalance', 'nhPull', 'nhSelector', 'nhCup', 'nhTeam', 'nhMilestone', 'nhUma', 'tblChangelog'];
/* Ảnh: lấy tên file mới nhất từ chính dữ liệu carat calc vừa tải (họ hay thay ảnh banner tạm bằng ảnh chính thức
   nét hơn), đè lên bảng tra tĩnh data/ucm_map.js */
function ucmFromApi(api) {
  if (typeof UCM == 'undefined' || !api || !Array.isArray(api.banner_timeline_data)) return;
  var tail = function (u, id) {
    var f = String(u || '').split('/').pop();
    return f.indexOf(id + '-') == 0 ? f.slice(String(id).length + 1).replace(/\.(webp|png)$/, '') : null;
  };
  api.banner_timeline_data.forEach(function (b) {
    if (b.image) UCM.BT[b.id] = String(b.image).split('/').pop();
    (b.banner_umas || []).forEach(function (x) {
      (x.umas || []).forEach(function (u) {
        var L = u.portrait_layers || {}, g = u.game_id, a = tail(L.base, g), f = tail(L.foreground, g);
        if (g && a) UCM.U[g] = f && f != a ? a + '|' + f : a;
      });
    });
    (b.banner_supports || []).forEach(function (x) {
      (x.support_cards || []).forEach(function (c) {
        var f = String(c.image_borderless || '').split('/').pop(), g = c.game_id;
        if (g && f.indexOf(g + '-') == 0) UCM.S[g] = f.slice(String(g).length + 1).replace(/\.webp$/, '');
      });
    });
  });
}
/* F = { api, gtc, gts, comp, nen } đã đọc JSON; old = danh mục lần trước (dùng khi GameTora lỗi) */
function extractJson(F, old) {
  var nen = F.nen ? F.nen.tables || F.nen : {};
  try { ucmFromApi(F.api); } catch (e) {}
  var eng = OC.build({ api: F.api, gtc: F.gtc, gts: F.gts, comp: F.comp, nhUma: nen.nhUma || [], today: TODAY, old: old });
  NEN_TABLES.forEach(function (n) { eng[n] = nen[n] || []; });
  var out = v3Compute(eng);
  out.eng = eng;
  out.src = 'json';
  return out;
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
