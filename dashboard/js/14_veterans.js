/* ===== Veterans: tủ trưng bày Uma đã train xong (từ file UmaLadder Companion) =====
   Nguồn: VETS = account.json .veterans (11_app.js compRefresh đọc bản chép du_lieu\companion_account.json).
   Chỉ có trên PC (không đẩy lên trang điện thoại). UmaLadder Companion lo phần phân tích spark,
   ở đây chỉ trưng bày: ảnh, điểm, chỉ số, sân/cự ly/chiến thuật, spark, cha mẹ. */
var VETS = null, VT_MAX = 1200;
var vtState = { sort: 'score', sc: 'all', lock: 0, q: '', all: 0 };
var VT_STAT = [['speed', 'Speed', 'Tốc độ'], ['stamina', 'Stamina', 'Sức bền'], ['power', 'Power', 'Sức mạnh'], ['guts', 'Guts', 'Ý chí'], ['wiz', 'Wit', 'Trí tuệ']];
var VT_APT = [
  [['turf', 'Turf'], ['dirt', 'Dirt']],
  [['short', 'Sprint'], ['mile', 'Mile'], ['medium', 'Medium'], ['long', 'Long']],
  [['front', 'Front'], ['pace', 'Pace'], ['late', 'Late'], ['end', 'End']],
];
var VT_BLUE = { 1: 'Speed', 2: 'Stamina', 3: 'Power', 4: 'Guts', 5: 'Wit' };
var VT_PINK = { 11: 'Turf', 12: 'Dirt', 21: 'Sprint', 22: 'Mile', 23: 'Medium', 24: 'Long', 31: 'Front', 32: 'Pace', 33: 'Late', 34: 'End' };
function vtLetter(n) {
  return 'GFEDCBAS'.charAt(Math.max(0, Math.min(7, (n || 1) - 1)));
}
/* spark: <1000 xanh (chỉ số), 1000-9999 hồng (sân/cự ly/chiến thuật), 8 chữ số = spark riêng (xanh lá), còn lại = trắng */
function vtSparks(fs) {
  var o = { blue: [], pink: [], green: [], white: 0, whiteStars: 0 };
  (fs || []).forEach(function (f) {
    var st = f % 10;
    if (f < 1000) o.blue.push([VT_BLUE[Math.floor(f / 100)] || '?', st]);
    else if (f < 10000) o.pink.push([VT_PINK[Math.floor(f / 100)] || '?', st]);
    else if (f >= 1e7) o.green.push(st);
    else {
      o.white++;
      o.whiteStars += st;
    }
  });
  return o;
}
function vtStars(n) {
  return '<i class="vt-st">' + '★★★'.slice(0, n) + '</i>';
}
function vtScen(id) {
  var L = (D && D.eng && D.eng.dmScenario) || [];
  var r = L.slice().sort(function (a, b) { return (a.Start || 0) - (b.Start || 0); })[id - 1];
  return r ? r.Scenario : X('Scenario ', 'Kịch bản ') + id;
}
function vtName(id) {
  var n = (M && M.umaName && M.umaName[id]) || '';
  return { c: n.replace(/\s*\[.*$/, '') || '#' + id, o: (n.match(/\[(.*)\]/) || [])[1] || '' };
}
function vtImg(id, cls) {
  return fr(id, '<img src="' + cardSrc(id) + '" alt="" loading="lazy" onerror="imgFb(this)">', cls || '');
}
function vtCard(v, rank) {
  var nm = vtName(v.card_id), sp = vtSparks(v.factors), s = v.stats || {}, ap = v.aptitudes || {};
  var mx = VT_MAX; /* cùng một thang cho mọi thẻ để so được với nhau */
  var par = (v.lineage || []).filter(function (p) { return p.position == 10 || p.position == 20; });
  return (
    '<article class="vt' + (rank <= 3 ? ' top t' + rank : '') + '">' +
    '<div class="vt-top">' + vtImg(v.card_id, 'vt-f') +
    '<div class="vt-id"><b>' + esc(nm.c) + '</b>' + (nm.o ? '<small>' + esc(nm.o) + '</small>' : '') + '<span class="vt-scn">' + esc(vtScen(v.scenario_id)) + '</span></div>' +
    '<div class="vt-score">' + (rank <= 3 ? '<span class="vt-rk">#' + rank + '</span>' : '') + '<b class="num">' + N(v.rank_score) + '</b><small>' + X('score', 'điểm') + (v.locked ? ' · 🔒' : '') + '</small></div></div>' +
    '<div class="vt-stats">' +
    VT_STAT.map(function (k) {
      var x = s[k[0]] || 0;
      return '<div class="vt-s"><span>' + X(k[1], k[2]) + '</span><i><em style="width:' + Math.round((x / mx) * 100) + '%"></em></i><b class="num">' + N(x) + '</b></div>';
    }).join('') +
    '</div><div class="vt-apt">' +
    VT_APT.map(function (g) {
      return '<span class="vt-ag">' + g.map(function (a) { var l = vtLetter(ap[a[0]]); return '<span class="vt-a l' + l + '" title="' + a[1] + '"><small>' + a[1] + '</small>' + l + '</span>'; }).join('') + '</span>';
    }).join('') +
    '</div><div class="vt-sp">' +
    sp.blue.map(function (b) { return '<span class="spk b">' + b[0] + vtStars(b[1]) + '</span>'; }).join('') +
    sp.pink.map(function (p) { return '<span class="spk p">' + p[0] + vtStars(p[1]) + '</span>'; }).join('') +
    sp.green.map(function (g) { return '<span class="spk g">' + X('Unique', 'Riêng') + vtStars(g) + '</span>'; }).join('') +
    (sp.white ? '<span class="spk w">' + sp.white + X(' white', ' trắng') + ' · ' + sp.whiteStars + '★</span>' : '') +
    '</div><div class="vt-ft"><span>🏆 ' + N((v.wins || []).length) + X(' wins', ' trận thắng') + '</span>' +
    (par.length ? '<span class="vt-par"><small>' + X('Parents', 'Cha mẹ') + '</small>' + par.map(function (p) { return '<span title="' + esc(vtName(p.card_id).c) + '">' + vtImg(p.card_id, 'vt-pf') + '</span>'; }).join('') + '</span>' : '') +
    '</div></article>'
  );
}
/* ===== Top 3 kiểu winning live (ảnh chibi), 4 hạng mục ===== */
var vtShow = { cat: 'score', sc: null };
function vtWhite(v) {
  var s = vtSparks(v.factors);
  return s.white * 100 + s.whiteStars;
}
/* số lần một Veteran của bạn được dùng làm cha/mẹ (lineage vị trí 10/20, owner 0, cùng thẻ + cùng spark) */
function vtParentCount(L) {
  var key = function (cid, fs) { return cid + ':' + (fs || []).slice().sort(function (a, b) { return a - b; }).join(','); };
  var byKey = {}, cnt = {};
  L.forEach(function (v) { byKey[key(v.card_id, v.factors)] = v.id; });
  L.forEach(function (v) {
    (v.lineage || []).forEach(function (p) {
      if ((p.position != 10 && p.position != 20) || p.owner_viewer_id) return;
      var id = byKey[key(p.card_id, p.factors)];
      if (id != null && id != v.id) cnt[id] = (cnt[id] || 0) + 1;
    });
  });
  return cnt;
}
function renderVetStage(L) {
  var el = $('vtStage');
  if (!el) return;
  var scs = {};
  L.forEach(function (v) { scs[v.scenario_id] = (scs[v.scenario_id] || 0) + 1; });
  if (vtShow.sc == null || !scs[vtShow.sc])
    vtShow.sc = +Object.keys(scs).sort(function (a, b) { return scs[b] - scs[a]; })[0];
  var pc = vtParentCount(L);
  var cats = [
    ['score', X('Highest rating', 'Điểm cao nhất')],
    ['white', X('Most white sparks', 'Nhiều spark trắng nhất')],
    ['scen', X('Top rating by scenario', 'Điểm cao nhất theo kịch bản')],
    ['par', X('Most used as parent', 'Làm cha mẹ nhiều nhất')],
  ];
  var c = vtShow.cat, P = L.slice(), val;
  if (c == 'scen') P = P.filter(function (v) { return v.scenario_id == vtShow.sc; });
  if (c == 'par') P = P.filter(function (v) { return pc[v.id]; });
  var k = {
    score: function (v) { return v.rank_score || 0; },
    scen: function (v) { return v.rank_score || 0; },
    white: vtWhite,
    par: function (v) { return pc[v.id] || 0; },
  }[c];
  P.sort(function (a, b) { return k(b) - k(a) || b.rank_score - a.rank_score; });
  var seen = {};
  P = P.filter(function (v) { /* mỗi trang phục một suất, để top 3 không trùng một Uma */
    if (seen[v.card_id]) return false;
    return (seen[v.card_id] = 1);
  }).slice(0, 3);
  val = function (v) {
    if (c == 'white') { var s = vtSparks(v.factors); return s.white + X(' white · ', ' trắng · ') + s.whiteStars + '★'; }
    if (c == 'par') return X('Parent ×', 'Làm cha mẹ ×') + pc[v.id] + ' · ' + N(v.rank_score);
    return N(v.rank_score) + X(' pts', ' điểm');
  };
  var figs = P.map(function (v, i) {
    var nm = vtName(v.card_id);
    return stageFig(
      {
        id: v.card_id,
        win: i == 0,
        attr: ' data-vq="' + esc(nm.c) + '"',
        tip: nm.c + (nm.o ? ' [' + nm.o + ']' : '') + ' · ' + vtScen(v.scenario_id),
        cap: '<span class="sg-rk r' + (i + 1) + '">' + (i + 1) + '</span><b>' + esc(nm.c) + '</b><small>' + val(v) + '</small>',
      },
      i == 0 ? 'c1' : ''
    );
  });
  el.innerHTML =
    '<div class="tabs">' + cats.map(function (x) { return '<button data-vsc="' + x[0] + '"' + (c == x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
    (c == 'scen'
      ? '<div class="tabs sg-sub">' + Object.keys(scs).sort(function (a, b) { return b - a; }).map(function (s) { return '<button data-vss="' + s + '"' + (vtShow.sc == s ? ' class="on"' : '') + '>' + esc(vtScen(+s)) + ' <small>' + scs[s] + '</small></button>'; }).join('') + '</div>'
      : '') +
    (figs.length
      ? '<div class="sg vt3"><div class="sg-g"><div class="sg-row">' + stageOrder(figs).join('') + '</div></div></div>'
      : '<p class="mut">' + X('Nothing to show yet.', 'Chưa có gì để trưng bày.') + '</p>');
}
function renderVets() {
  var box = $('vtBox');
  if (!box) return;
  if (!VETS || !VETS.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  var L = VETS.slice();
  VT_MAX = Math.max.apply(null, [1200].concat(L.map(function (v) { var s = v.stats || {}; return Math.max(s.speed || 0, s.stamina || 0, s.power || 0, s.guts || 0, s.wiz || 0); })));
  var scs = {};
  L.forEach(function (v) { scs[v.scenario_id] = (scs[v.scenario_id] || 0) + 1; });
  var q = vtState.q.trim().toLowerCase();
  var F = L.filter(function (v) {
    if (vtState.sc != 'all' && v.scenario_id != vtState.sc) return false;
    if (vtState.lock && !v.locked) return false;
    if (q) { var n = vtName(v.card_id); if ((n.c + ' ' + n.o).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  });
  var key = {
    score: function (v) { return v.rank_score || 0; },
    speed: function (v) { return (v.stats || {}).speed || 0; },
    stamina: function (v) { return (v.stats || {}).stamina || 0; },
    wins: function (v) { return (v.wins || []).length; },
    sparks: function (v) { var s = vtSparks(v.factors); return s.blue.concat(s.pink).reduce(function (a, b) { return a + b[1]; }, 0) * 10 + s.whiteStars; },
  }[vtState.sort];
  F.sort(function (a, b) { return key(b) - key(a) || b.rank_score - a.rank_score; });
  var byScore = L.slice().sort(function (a, b) { return b.rank_score - a.rank_score; }).map(function (v) { return v.id; });
  var shown = vtState.all ? F : F.slice(0, 12);
  var chip = function (attr, val, on, label) { return '<button data-' + attr + '="' + val + '"' + (on ? ' class="on"' : '') + '>' + label + '</button>'; };
  renderVetStage(L);
  $('vtCnt').textContent = N(L.length);
  $('vtBar').innerHTML =
    '<div class="tabs">' +
    [['score', X('Score', 'Điểm')], ['speed', 'Speed'], ['stamina', 'Stamina'], ['sparks', X('Sparks', 'Spark')], ['wins', X('Wins', 'Thắng')]].map(function (s) { return chip('vs', s[0], vtState.sort == s[0], s[1]); }).join('') +
    '</div><div class="tabs">' + chip('vc', 'all', vtState.sc == 'all', X('All scenarios', 'Mọi kịch bản')) +
    Object.keys(scs).sort(function (a, b) { return b - a; }).map(function (k) { return chip('vc', k, vtState.sc == k, esc(vtScen(+k)) + ' <small>' + scs[k] + '</small>'); }).join('') +
    chip('vl', 1, vtState.lock, '🔒 ' + X('Locked', 'Đã khoá')) + '</div>' +
    '<input id="vtQ" type="search" value="' + esc(vtState.q) + '" placeholder="' + X('Search Uma', 'Tìm Uma') + '">';
  $('vtOut').innerHTML = F.length
    ? '<div class="vt-grid">' + shown.map(function (v) { return vtCard(v, byScore.indexOf(v.id) + 1); }).join('') + '</div>' +
      (F.length > shown.length ? '<button class="btn vt-more" data-vm="1">' + X('Show all ', 'Xem tất cả ') + F.length + '</button>' : '')
    : '<p class="mut">' + X('No Veteran matches.', 'Không có Veteran nào khớp.') + '</p>';
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('#vtBox [data-vs],#vtBox [data-vc],#vtBox [data-vl],#vtBox [data-vm],#vtBox [data-vsc],#vtBox [data-vss],#vtBox [data-vq]');
  if (!b) return;
  var d = b.dataset;
  if (d.vsc) vtShow.cat = d.vsc;
  if (d.vss) vtShow.sc = +d.vss;
  if (d.vq) {
    vtState.q = vtState.q == d.vq ? '' : d.vq;
    renderVets();
    $('vtOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (d.vs) vtState.sort = d.vs;
  if (d.vc) vtState.sc = d.vc;
  if (d.vl) vtState.lock = vtState.lock ? 0 : 1;
  if (d.vm) vtState.all = 1;
  renderVets();
});
document.addEventListener('input', function (e) {
  if (e.target.id != 'vtQ') return;
  vtState.q = e.target.value;
  var p = e.target.selectionStart;
  renderVets();
  var i = $('vtQ');
  i.focus();
  i.setSelectionRange(p, p);
});
