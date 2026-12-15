/* Khởi động: mở file, tự tải lại, chuyển trang (#/home...), hiệu ứng cuộn, gắn sự kiện cho nút.
   File này phải nạp CUỐI CÙNG vì nó gọi hàm của mọi file khác. */
'use strict';

var lastMod = 0;
/* Chạy bằng du_lieu JSON (xem cuối file) */
var JS = { on: false, ms: {}, xlMs: 0 };
var JS_FILES = { api: 'calculator-data.json', gtc: 'gametora_character-cards.json', gts: 'gametora_support-cards.json', comp: 'companion_account.json', nen: 'oishi_nen.json', st: 'tai_du_lieu.json' };

function renderAll() {
  $('today').textContent = dmy(TODAY);
  hero();
  kpis();
  renderPullCard();
  renderSoon();
  renderBanners();
  renderCM();
  renderHof();
  renderPlan();
  renderScn();
  renderMonthly();
  renderChecks();
  renderColl();
  if (typeof renderVets == 'function') renderVets();
  renderJourney();
  renderRecap();
  statusBar();
  staleWarn();
  whatsNew();
  renderWeekly();
  renderFvr();
  nhRender();
  reveal();
  countUp(document.querySelector('.hero .v'), M.today.bal);
  if (PAGE == 'plan') balChart();
}
function statusBar() {
  var el = $('sbar'),
    it = [];
  var g = grade(M.today.bal);
  it.push(
    '<a href="#/plan/bal" class="si"><small>' +
      X('Carats today', 'Carat hôm nay') +
      '</small><b>' +
      N(M.today.bal) +
      '</b><span class="grade ' +
      g[0] +
      '">' +
      g[1] +
      '</span>' +
      (typeof nhPaid == 'function' && nhPaid() > 0
        ? '<span class="mut" title="' + X('Paid carats, not in the forecast', 'Carat trả phí, không tính vào dự báo') + '">+' + N(nhPaid()) + X(' paid', ' trả phí') + '</span>'
        : '') +
      '</a>',
  );
  var n = M.next;
  it.push(
    '<a href="' + (n ? '#/banners/bn-' + n.s : '#/banners') + '" class="si"><small>' +
      X('Next pull', 'Pull kế tiếp') +
      '</small>' +
      (n
        ? '<b>' +
          inDays(n.ntx - TODAY) +
          '</b><span class="mut">' +
          esc(
            nm(
              n.c.filter(function (c) {
                return c.tgt && c.id;
              })[0] ||
                n.c[0] ||
                {},
            ) || bnName(n),
          ) +
          '</span>'
        : '<b>—</b>') +
      '</a>',
  );
  var nc = M.nextCM,
    sc = cmSched(nc),
    now = nowVN(),
    st = null;
  if (sc) {
    var LB = [
      X('Registration', 'Mở đăng ký'),
      'Round 1',
      'Round 2',
      X('Finals reg. closes', 'Đóng ĐK Finals'),
      'Finals',
    ];
    sc.forEach(function (x, i) {
      if (!st && x[1] > now) st = [LB[i], x[1]];
    });
  }
  it.push(
    '<a href="#/cm/cm" class="si"><small>' +
      (nc ? 'CM' + nc['CM'] : 'CM') +
      '</small>' +
      (st ? '<b>' + st[0] + '</b><span class="mut">' + cmLeft(st[1]) + '</span>' : '<b>—</b>') +
      '</a>',
  );
  var cur =
    M.B.filter(function (b) {
      return b.s <= TODAY && b.e >= TODAY && b.dot;
    })[0] ||
    M.B.filter(function (b) {
      return b.s > TODAY && b.dot;
    })[0];
  if (cur)
    it.push(
      '<a href="#/banners/bn-' + cur.s + '" class="si dt"><small>' +
        (cur.s <= TODAY ? X('Campaign now', 'Đợt hiện tại') : X('Next campaign', 'Đợt tới')) +
        '</small><b>' +
        esc(String(cur.dot).replace(/[,\s]*part\s*\d+/i, '')) +
        '</b></a>',
    );
  el.innerHTML = it.join('');
  el.hidden = false;
}
var STALE_DAYS = 7,
  CK_KNOWN = ['Uma trong banner không có ở sheet Uma', 'Thẻ trong banner thiếu ID'],
  CK_BASE = 2;
/* Mục Kiểm tra đã biết (bỏ qua khi cảnh báo). v3: cột Known; file cũ: so theo tên */
function KNOWN_CK(c) {
  return c[5] === true || CK_KNOWN.indexOf(String(c[0])) >= 0;
}
/* Số thứ tự của mục kiểm tra */
function CK_REF(c) {
  return '#' + (c[4] || '?');
}
function staleWarn() {
  var W = [],
    ms = D.savedMs || 0;
  if (ms) {
    var ageJ = Math.floor((Date.now() - ms) / 864e5);
    if (ageJ >= 2) W.push(X('Game data is ' + ageJ + ' days old.', 'Dữ liệu game đã ' + ageJ + ' ngày chưa cập nhật.'));
    var stF = D.jsonSt && D.jsonSt.files;
    if (stF) Object.keys(stF).forEach(function (k) {
      if (stF[k] && stF[k].ok === false) W.push(X('Download failed: ', 'Tải lỗi: ') + esc(k));
    });
  }
  var lastNK = M.NK.length
    ? Math.max.apply(
        null,
        M.NK.map(function (r) {
          return num(r['Ngày']);
        }),
      )
    : null;
  if (lastNK != null && TODAY - lastNK > 35)
    W.push(X('No balance logged for ' + (TODAY - lastNK) + ' days.', 'Đã ' + (TODAY - lastNK) + ' ngày chưa ghi số dư.'));
  var bad = (M.checks || []).filter(function (c) {
    return num(c[1]) > 0 && !KNOWN_CK(c);
  });
  bad.forEach(function (c) {
    W.push('<b>#' + (c[4] || '?') + '</b> ' + esc(V(c[0])) + ' · ' + N(num(c[1])));
  });
  var el = $('stale');
  if (!W.length) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.innerHTML =
    '<span class="ic">!</span><div><b>' +
    X('Needs attention', 'Cần xem lại') +
    '</b><ul>' +
    W.map(function (w) {
      return '<li>' + w + '</li>';
    }).join('') +
    '</ul></div><a href="#/plan/kt">' +
    X('Open checks', 'Xem kiểm tra') +
    '</a>';
  el.hidden = false;
}
var autoT = 0;
async function autoOpen() {
  await jsonLoad(0).catch(function () {});
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState == 'visible' && M && Date.now() - autoT > 3000) {
    autoT = Date.now();
    autoOpen(true);
    compRefresh(0);
    if (typeof phoneSyncSoon == 'function') phoneSyncSoon(2500); /* quay lại dashboard: kiểm tra trang điện thoại */
  }
});

/* ===== Motion (Apple-style): content rises and fades in as it scrolls into view; numbers count up once ===== */
var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var revIO =
  !RM && 'IntersectionObserver' in window
    ? new IntersectionObserver(
        function (es) {
          es.forEach(function (e) {
            if (e.isIntersecting) {
              e.target.classList.add('in');
              revIO.unobserve(e.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
      )
    : null;
function reveal() {
  if (!revIO) return;
  [].forEach.call(document.querySelectorAll('.card,.bnx,.kpi,.phead,.hero,.campb,.sev,.wv,.tro,.ji'), function (el) {
    if (el.classList.contains('rv')) return;
    el.classList.add('rv');
    var i = el.parentElement ? [].indexOf.call(el.parentElement.children, el) : 0;
    el.style.setProperty('--d', Math.min(i, 6) * 70 + 'ms');
    revIO.observe(el);
  });
}
var counted = false;
function countUp(el, to) {
  if (RM || counted || !el || !isFinite(to)) return;
  counted = true;
  var t0 = performance.now(),
    dur = 1100,
    node = [].filter.call(el.childNodes, function (n) {
      return n.nodeType == 3 && /\d/.test(n.textContent);
    })[0];
  if (!node) return;
  (function step(t) {
    var k = Math.min(1, (t - t0) / dur),
      e = 1 - Math.pow(1 - k, 4);
    node.textContent = N(to * e);
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
var PAGE = 'home';
function route() {
  var h = (location.hash || '').replace(/^#\/?/, '').split('/'),
    p = h[0] || 'home';
  if (!document.querySelector('.page[data-page="' + p + '"]')) p = 'home';
  var ch = p != PAGE;
  PAGE = p;
  document.body.className = document.body.className.replace(/\bpg-\S+/g, '').trim() + ' pg-' + p;
  [].forEach.call(document.querySelectorAll('.page'), function (x) {
    x.hidden = x.dataset.page != p;
  });
  [].forEach.call(document.querySelectorAll('#pnav a'), function (a) {
    a.classList.toggle('on', a.getAttribute('href') == '#/' + p);
  });
  if (M && p == 'plan') balChart();
  reveal();
  if (h[1] && M) jumpTo(h[1]);
  else if (ch) window.scrollTo(0, 0);
}
/* Cuộn tới đúng phần (#/plan/bal → #sec-bal, #/banners/bn-<ngày> → thẻ banner) và nháy viền một chút */
function jumpTo(k) {
  var el = $('sec-' + k) || $(k);
  if (!el && /^bn-/.test(k) && typeof renderBanners == 'function') {
    if (bnF != 'all') {
      bnF = 'all';
      [].forEach.call($('bnTabs').children, function (x) {
        x.classList.toggle('on', x.dataset.f == 'all');
      });
    }
    bnMore = true;
    renderBanners();
    el = $(k);
  }
  if (!el) return window.scrollTo(0, 0);
  el.classList.add('in');
  var go = function () {
    var hd = document.querySelector('header'),
      off = (hd && getComputedStyle(hd).position == 'sticky' ? hd.getBoundingClientRect().height : 0) + 14;
    var y = Math.round(el.getBoundingClientRect().top + window.scrollY - off);
    if (Math.abs(window.scrollY - y) > 6) window.scrollTo(0, y);
  };
  go();
  /* ảnh / hiệu ứng phía trên có thể đẩy bố cục: chỉnh lại sau khi trang ổn định */
  setTimeout(go, 250);
  setTimeout(go, 800);
  el.classList.remove('jump');
  void el.offsetWidth;
  el.classList.add('jump');
  setTimeout(function () {
    el.classList.remove('jump');
  }, 1600);
}
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[href^="#/"]');
  if (a && a.getAttribute('href') == location.hash) {
    e.preventDefault();
    route();
  }
});
window.addEventListener('hashchange', route);

function show(data) {
  D = data;
  M = nhBuild();
  RMAP = null;
  $('start').hidden = true;
  $('app').hidden = false;
  $('btnPhone').hidden = false;
  $('btnLog').hidden = false;
  $('fileChip').hidden = false;
  $('fileChip').classList.toggle('off', !!data.cached || jsonBad(data));
  $('fileTxt').textContent = fileLabel(data);
  $('fileChip').title = X('Game data: umacaratcalculator + GameTora', 'Dữ liệu game: umacaratcalculator + GameTora');
  $('btnReload').hidden = false;
  $('pnav').hidden = false;
  renderAll();
  var hh = (location.hash || '').replace(/^#\/?/, '').split('/');
  if (hh[1] && !show.done) setTimeout(function () { jumpTo(hh[1]); }, 300);
  show.done = 1;
  autoGmap();
  compRefresh(0); /* thẻ đã có: đọc thẳng từ Companion */
  if (typeof phoneSyncSoon == 'function') phoneSyncSoon(1500); /* tự đồng bộ trang điện thoại */
  else if (typeof syncChip == 'function' && SYNC_st) syncChip(SYNC_st[0], SYNC_st[1]);
}
/* Mở thư mục Documents\Oishi (một lần), đọc du_lieu rồi tính */
async function startFolder() {
  $('err').textContent = '';
  var ok = await jsonLoad(1, true).catch(function (e) {
    $('err').textContent = (e && e.message) || String(e);
    return false;
  });
  if (!ok && !$('err').textContent)
    $('err').textContent = X('No game data found in du_lieu (calculator-data.json, oishi_nen.json).', 'Không thấy dữ liệu game trong du_lieu (calculator-data.json, oishi_nen.json).');
  return ok;
}
async function reload() {
  $('btnReload').classList.remove('nudge');
  if (!(await startFolder()) && M) $('fileTxt').textContent = $('err').textContent;
}
$('btnStart').onclick = startFolder;
$('btnReload').onclick = reload;
$('btnPhone').onclick = exportPhone;
$('btnLang').onclick = function () {
  LANG = LANG == 'vi' ? 'en' : 'vi';
  try {
    localStorage.setItem('oishi3-lang', LANG);
  } catch (e) {}
  applyLang();
  if (M) {
    renderAll();
    $('fileTxt').textContent = fileLabel(D);
  }
};
applyLang();
$('btnLog').onclick = function () {
  nhOpen();
};

$('bcols').onclick = function (e) {
  var b = e.target.closest('[data-more]');
  if (!b) return;
  bnMore = !bnMore;
  renderBanners();
};
$('svKind').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  svState.k = b.dataset.k;
  svState.t = 'all';
  renderColl();
};
$('svOwn').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  svState.o = b.dataset.o;
  [].forEach.call(this.children, function (x) {
    x.classList.toggle('on', x === b);
  });
  renderColl();
};
$('svType').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  svState.t = b.dataset.t;
  renderColl();
};
$('svQ').oninput = function () {
  svState.q = this.value;
  renderColl();
};
$('svApt').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.clr) svState.ap = {};
  else if (b.dataset.th) svState.th = b.dataset.th;
  else {
    var g = b.dataset.g;
    svState.ap[g] = svState.ap[g] == b.dataset.a ? null : b.dataset.a;
  }
  renderColl();
};
$('hof').onclick = function (e) {
  var b = e.target.closest('.tro');
  if (!b) return;
  hofSel = +b.dataset.id;
  renderHof();
  var d = document.querySelector('.cabdet');
  if (d) d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
$('scn').addEventListener('click', function (e) {
  var b = e.target.closest('.scr');
  if (b) {
    var k = b.dataset.k,
      o = b.dataset.kind == 'pl' ? SCN.off : SCN.add;
    if (o[k]) delete o[k];
    else o[k] = 1;
  } else if (e.target.closest('.screset')) SCN = { off: {}, add: {} };
  else if (e.target.closest('.scmore')) {
    SCN_ALL = !SCN_ALL;
    renderScn();
    return;
  } else return;
  renderScn();
  balChart();
});
$('recap').addEventListener('click', function (e) {
  var y = e.target.closest('[data-y]');
  if (y) {
    RC_Y = +y.dataset.y;
    renderRecap();
  }
  if (e.target.closest('.rcsave')) recapSave();
});
$('cman').addEventListener('click', function (e) {
  var tr = e.target.closest('tr[data-cm]');
  if (!tr) return;
  hofSel = +tr.dataset.cm;
  renderHof();
  var d = document.querySelector('.cabdet');
  if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('rpBar').addEventListener('click', function (e) {
  if (e.target.closest('#rpPick')) rpConnect(true);
  if (e.target.closest('#rpRe')) rpConnect('re');
});
try {
  RACES = JSON.parse(localStorage.getItem('oishi-races') || '{}') || {};
} catch (e) {
  RACES = {};
}
(function () {
  var tr = location.search.match(/[?&]races=([^&]+)/);
  if (tr)
    (async function () {
      for (var fn of decodeURIComponent(tr[1]).split(',')) {
        try {
          var r = await rpParse(fn, await (await fetch(fn)).text());
          if (r) RACES[r.cm] = r;
        } catch (e) {}
      }
      if (M) {
        renderHof();
        renderJourney();
        renderRecap();
      }
    })();
})();
setTimeout(function () {
  rpConnect(false);
}, 400);
$('jView').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  jState.v = b.dataset.v;
  renderJourney();
};
$('jType').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  jState.t = b.dataset.t;
  renderJourney();
};
route();
$('bnTabs').onclick = function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  bnF = b.dataset.f;
  bnMore = false;
  [].forEach.call(this.children, function (x) {
    x.classList.toggle('on', x === b);
  });
  renderBanners();
};
var rzT;
window.addEventListener('resize', function () {
  clearTimeout(rzT);
  rzT = setTimeout(function () {
    if (M && PAGE == 'plan') balChart();
  }, 200);
});
setInterval(function () {
  if (!M) return;
  var t = calcToday();
  if (t !== TODAY) {
    TODAY = t;
    M = nhBuild();
    renderAll();
  } else renderCM();
}, 60000);
nhPull(); /* đọc nhap.json trên GitHub khi mở trang */
nrLoad(); /* đọc nhap_rieng.json (ghi chú, cột mốc) nếu đã cấp quyền thư mục */
setInterval(function () {
  if (document.visibilityState == 'visible' && NH_st != 'sync' && NH_st != 'wait') nhPull();
}, 5 * 60000);
(async function () {
  /* v6.0: bản app trên GitHub (không có thư mục) do 19_app.js tự nạp từ summary.json */
  if (document.querySelector('meta[name="oishi-app"]') || /[?&]remote=/.test(location.search)) return;
  var qj = new URLSearchParams(location.search).get('json');
  if (qj && /^https?:/.test(location.protocol) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    /* thử nghiệm trên máy: ?json=thu_muc_co_cac_file_du_lieu */
    try {
      var F = {}, ms = {};
      for (var k in JS_FILES) {
        var rq = await fetch(qj.replace(/\/?$/, '/') + JS_FILES[k], { cache: 'no-store' });
        F[k] = rq.ok ? await rq.json() : null;
        ms[k] = rq.ok ? Date.now() : 0;
      }
      jsonShow(F, ms);
      return;
    } catch (e) {
      $('err').textContent = 'JSON test load failed: ' + e.message;
    }
  }
  try {
    var c = JSON.parse(localStorage.getItem('oishi3-cache') || 'null');
    if (c) {
      c.cached = true;
      show(c);
    }
  } catch (e) {}
  try {
    if (FSA) {
      if (!(await jsonLoad(0).catch(function () { return false; })) && M) $('btnReload').classList.add('nudge');
    }
  } catch (e) {}
})();

/* ===== Nguồn dữ liệu (v4.2: không còn Excel) =====
   Tác vụ Windows "Oishi - tai du lieu game" (Cong_cu\tai_du_lieu_game.ps1) tải API carat calc + GameTora vào
   Documents\Oishi\du_lieu mỗi 6 giờ. Dashboard đọc các file đó + bản nền oishi_nen.json (bảng nhập cố định, mọi thay đổi
   sau đó đi qua Log/Settings) + companion_account.json, tự dựng danh mục (15_catalog.js) rồi tính (13_engine.js). */
async function jsonDir(ask) {
  var root = typeof nrDir == 'function' ? await nrDir(ask ? 2 : 0).catch(function () { return null; }) : null;
  if (!root) return null;
  try { return await root.getDirectoryHandle('du_lieu'); } catch (e) { return null; }
}
async function jsonRead(dl, n) {
  try {
    var f = await (await dl.getFileHandle(n)).getFile();
    return { ms: f.lastModified, j: JSON.parse(await f.text()) };
  } catch (e) { return null; }
}
async function jsonWrite(dl, n, o) {
  var fh = await dl.getFileHandle(n, { create: true }), w = await fh.createWritable();
  await w.write(JSON.stringify(o));
  await w.close();
}
async function jsonLoad(ask, force) {
  if (typeof OC == 'undefined') return false;
  var dl = await jsonDir(ask);
  if (!dl) return false;
  var ms = {}, k;
  for (k in JS_FILES) {
    try { ms[k] = (await (await dl.getFileHandle(JS_FILES[k])).getFile()).lastModified; } catch (e) { ms[k] = 0; }
  }
  if (!ms.api || !ms.nen) return false; /* chưa có dữ liệu game hoặc bản nền */
  if (!force && JS.on && D && !D.cached && JSON.stringify(ms) == JSON.stringify(JS.ms)) return true;
  var F = {};
  for (k in JS_FILES) {
    var r = ms[k] ? await jsonRead(dl, JS_FILES[k]) : null;
    F[k] = r ? r.j : null;
  }
  if (!F.api || !F.nen) return false;
  jsonShow(F, ms);
  return true;
}
function jsonShow(F, ms) {
  var out = extractJson(F, D && D.eng ? D.eng : null);
  out.savedMs = ms.api;
  out.savedLabel = savedLabel(ms.api);
  out.jsonSt = F.st || null;
  out.jsonMs = ms;
  if (ms.comp) out.eng.__comp = ms.comp;
  JS.on = true;
  JS.ms = ms;
  try { localStorage.setItem('oishi3-cache', JSON.stringify(out)); } catch (e) {}
  show(out);
}
function jsonBad(d) {
  if (!d || d.src != 'json') return false;
  var st = d.jsonSt && d.jsonSt.files, bad = false;
  if (st) Object.keys(st).forEach(function (k) { if (st[k] && st[k].ok === false) bad = true; });
  return bad || Date.now() - (d.savedMs || 0) > 2 * 864e5;
}
function fileLabel(d) {
  var c = d.cached ? X('Cached · ', 'Bản lưu tạm · ') : '';
  return c + X('Data ', 'Dữ liệu ') + (d.savedLabel || '') + (jsonBad(d) ? X(' · out of date', ' · cần cập nhật') : '');
}

/* ===== Collection đọc thẳng từ UmaLadder Companion (account.json) =====
   Chrome không cho trang web đọc AppData\Roaming, nên tác vụ Windows "Oishi - chep Companion" (Cong_cu\chep_companion.ps1)
   chép account.json sang Documents\Oishi\du_lieu\companion_account.json mỗi khi nó đổi. Dashboard đọc bản chép đó
   mỗi khi mở / quay lại tab, cập nhật Uma + Support đã có, LB, sao rồi tính lại; trang điện thoại theo nhờ tự đồng bộ. */
var COMP = { st: '', at: 0 }, COMP_busy = 0;
async function compFile(ask) {
  /* ask: được xin quyền; nếu chưa từng chọn thư mục Oishi thì mở hộp chọn (nrDir 2) */
  var root = typeof nrDir == 'function' ? await nrDir(ask ? 2 : 0).catch(function (e) { COMP.err = e && e.message; return null; }) : null;
  if (!root) {
    COMP.st = 'perm';
    return null;
  }
  try {
    return await (await (await root.getDirectoryHandle('du_lieu')).getFileHandle('companion_account.json')).getFile();
  } catch (e) {
    COMP.st = 'none';
    return null;
  }
}
function compApply(eng, J) {
  var tr = J.trainees || [], sc = J.support_cards || [], nv = function (v) { return v == null ? null : v; };
  eng.dmOwned = tr.map(function (t) { return { 'Card Type': 'Uma', ID: t.card_id, Stars: nv(t.stars), Potential: nv(t.potential), LB: null, Level: null }; })
    .concat(sc.map(function (s) { return { 'Card Type': 'Support', ID: s.card_id, Stars: null, Potential: null, LB: nv(s.limit_break), Level: nv(s.level) }; }));
  var ou = {}, os = {};
  tr.forEach(function (t) { ou[t.card_id] = 1; });
  sc.forEach(function (s) { if (s.limit_break != null) os[s.card_id] = s.limit_break; });
  eng.dmUma = (eng.dmUma || []).map(function (u) { return Object.assign({}, u, { Owned: ou[u['Uma ID']] ? 'Yes' : null }); });
  eng.dmSupport = (eng.dmSupport || []).map(function (r) {
    var id = r['Card ID'];
    return Object.assign({}, r, { Owned: id in os ? 'Yes' : null, LB: id in os ? os[id] : null });
  });
}
async function compRefresh(ask) {
  if (!D || !D.eng || typeof OE == 'undefined' || COMP_busy) return compBar();
  COMP_busy = 1;
  try {
    var f = await compFile(ask);
    if (!f) return;
    if (!JS.on && ask && (await jsonLoad(0).catch(function () { return false; }))) return;
    COMP.at = f.lastModified;
    COMP.st = 'ok';
    if (D.eng.__comp == f.lastModified && typeof VETS != 'undefined' && VETS) return;
    var J = JSON.parse(await f.text());
    if (!J || !Array.isArray(J.trainees) || !Array.isArray(J.support_cards) || !J.trainees.length) {
      COMP.st = 'bad';
      return;
    }
    if (typeof VETS != 'undefined') VETS = Array.isArray(J.veterans) ? J.veterans : null;
    if (D.eng.__comp == f.lastModified) return typeof renderVets == 'function' && renderVets();
    compApply(D.eng, J);
    D.eng.__comp = f.lastModified;
    var y = window.scrollY;
    M = nhBuild();
    renderAll();
    window.scrollTo(0, y);
    if (typeof phoneSyncSoon == 'function') phoneSyncSoon(3000);
  } catch (e) {
    COMP.st = 'bad';
    console.warn('companion', e);
  } finally {
    COMP_busy = 0;
    compBar();
  }
}
function compBar() {
  var el = $('compBar');
  if (!el || !D || !D.eng) return;
  var t = COMP.at ? new Date(COMP.at) : null;
  var when = t ? dm(Math.floor((t.getTime() - t.getTimezoneOffset() * 6e4) / 864e5) + 25569) + ', ' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) : '';
  var L = {
    ok: ['ok', X('Companion · ', 'Companion · ') + when],
    perm: ['', X('Companion not connected', 'Chưa kết nối Companion')],
    none: ['', X('No Companion data', 'Chưa có dữ liệu Companion')],
    bad: ['bad', X('Companion file unreadable', 'Không đọc được file Companion')],
  }[COMP.st || 'none'];
  el.innerHTML = '<span class="cb-t"><span class="cb-d ' + L[0] + '"></span>' + L[1] + '</span>' + (COMP.st == 'perm' ? '<button class="btn p" data-c="allow">' + X('Allow', 'Cho phép') + '</button>' : '');
  el.hidden = false;
}
document.addEventListener('click', function (e) {
  if (e.target.closest && e.target.closest('#compBar [data-c=allow]')) compRefresh(1);
});
