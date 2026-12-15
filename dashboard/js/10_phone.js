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
        id: p.id,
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
  var b = typeof text == 'string' ? new TextEncoder().encode(text) : text, h = new TextEncoder().encode('blob ' + b.length + '\0'), all = new Uint8Array(h.length + b.length);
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
/* v6.0: trang điện thoại = chính dashboard (một app). Đọc trên máy: Oishi_Dashboard.html + mọi css/js/data nó nạp
   + dashboard/app (manifest, service worker, icon) rồi dựng bản cho GitHub Pages:
   index.html = vỏ dashboard + <meta oishi-app remote> + manifest, mọi file kèm ?v=<build> để điện thoại không giữ bản cũ.
   ask = đang có cú bấm chuột nên được xin lại quyền thư mục. */
var APP_ASSETS = [['app/manifest.webmanifest', 'manifest.webmanifest'], ['app/sw.js', 'sw.js'], ['app/icon-192.png', 'icon-192.png', 1], ['app/icon-512.png', 'icon-512.png', 1]];
async function fsBin(dir, path) {
  var parts = path.split('/'), name = parts.pop();
  for (var i = 0; i < parts.length; i++) dir = await dir.getDirectoryHandle(parts[i]);
  return new Uint8Array(await (await (await dir.getFileHandle(name)).getFile()).arrayBuffer());
}
function appIndex(shell, build) {
  return shell
    .replace(/<meta charset="utf-8">|<head>/, '$&\n<meta name="oishi-build" content="' + build + '">\n<meta name="oishi-app" content="remote">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
    .replace(/((?:href|src)="dashboard\/[^"?]+)"/g, '$1?v=' + build + '"');
}
async function phoneCode(ask) {
  var root = null, pdir = null, app = null;
  if (typeof nrDir == 'function') root = await nrDir(ask ? 1 : 0).catch(function () { return null; });
  if (root) pdir = await root.getDirectoryHandle('Oishi_phone').catch(function () { return null; });
  if (!pdir) pdir = await permOk(await idb.get('phoneDir').catch(function () { return null; }), ask);
  if (root) {
    try {
      var shell = await fsGet(root, 'Oishi_Dashboard.html'), dash = await root.getDirectoryHandle('dashboard'), files = {}, seen = {}, m, re = /(?:href|src)="dashboard\/([^"?]+)"/g, all = shell;
      while ((m = re.exec(shell))) {
        if (seen[m[1]]) continue;
        seen[m[1]] = 1;
        files['dashboard/' + m[1]] = await fsGet(dash, m[1]);
        all += '\n' + m[1] + '\n' + files['dashboard/' + m[1]];
      }
      for (var i = 0; i < APP_ASSETS.length; i++) {
        var a = APP_ASSETS[i];
        files[a[1]] = a[2] ? await fsBin(dash, a[0]) : await fsGet(dash, a[0]);
        all += '\n' + a[1] + '\n' + (a[2] ? files[a[1]].length : files[a[1]]);
      }
      var build = hexOf(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(all))).slice(0, 10);
      files['index.html'] = appIndex(shell, build);
      app = { files: files, build: build };
    } catch (e) {
      console.warn('oishi app build', e);
    }
  }
  return { pdir: pdir, app: app, built: !!app };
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
    if (f.app) {
      build = f.app.build;
      files = f.app.files;
    }
    var S = phoneSummary(), gen = S.generated;
    if (typeof UCM != 'undefined') S.ucm = UCM; /* ảnh banner mới nhất (đã cập nhật từ dữ liệu game trên PC) */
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
      var ents = [];
      for (var q = 0; q < put.length; q++) {
        var fp = put[q], fc = files[fp];
        if (typeof fc == 'string') ents.push({ path: fp, mode: '100644', type: 'blob', content: fc });
        else {
          /* file nhị phân (icon): tạo blob base64 trước */
          var bs = '';
          for (var k2 = 0; k2 < fc.length; k2 += 0x8000) bs += String.fromCharCode.apply(null, fc.subarray(k2, k2 + 0x8000));
          var bl = await ghApi(cf, 'POST', 'git/blobs', { content: btoa(bs), encoding: 'base64' });
          ents.push({ path: fp, mode: '100644', type: 'blob', sha: bl.sha });
        }
      }
      var nt = await ghApi(cf, 'POST', 'git/trees', { base_tree: cm.tree.sha, tree: ents });
      var nc = await ghApi(cf, 'POST', 'git/commits', { message: 'Oishi: auto sync ' + isoT(Date.now()) + ' (' + (put.length > 4 ? put.length + ' files' : put.join(', ')) + ')', tree: nt.sha, parents: [head] });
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
