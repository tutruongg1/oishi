/* Dùng chung cho mọi trang: ngôn ngữ EN/VI (X, V, applyLang), $, ngày tháng, hạng an toàn (grade),
   nhãn độ tin cậy (conf), ảnh thẻ (cardImg, fr = khung theo độ hiếm), biểu tượng loại thẻ. */
'use strict';

LANG = 'en';
try {
  LANG = localStorage.getItem('oishi3-lang') || 'en';
} catch (e) {}
function X(en, vi) {
  return LANG == 'vi' ? vi : en;
}
function V(v) {
  v = String(v == null ? '' : v);
  if (LANG == 'vi') return v;
  if (VAL[v]) return VAL[v];
  return v.replace(/^Rerun lần (\d+)/, 'Rerun $1').replace(/^Thiếu/, 'Short');
}
function applyLang() {
  document.documentElement.lang = LANG;
  [].forEach.call(document.querySelectorAll('[data-vi]'), function (e) {
    if (e.dataset.en == null) e.dataset.en = e.innerHTML;
    e.innerHTML = LANG == 'vi' ? e.dataset.vi : e.dataset.en;
  });
  $('btnLang').textContent = LANG == 'vi' ? 'EN' : 'VI';
}
function $(id) {
  return document.getElementById(id);
}
var cardSrc = function (id) {
  return id >= 100000
    ? GT + 'characters/chara_stand_' + String(id).slice(0, 4) + '_' + id + '.png'
    : GT + 'supports/support_card_s_' + id + '.png';
};

/* Xác suất để hiển thị (như carat calc v2.34): không thể xảy ra với số lượt này → "–" (không ghi 0%),
   rất nhỏ → "<1%", gần chắc nhưng chưa chắc → ">99%" */
function odds(p) {
  if (p == null || !isFinite(p)) return '';
  if (p <= 1e-9)
    return '<span title="' + X("Can't happen with this many pulls", 'Không thể xảy ra với số lượt này') + '">–</span>';
  if (p < 0.005) return '&lt;1%';
  if (p < 1 && p > 0.995) return '&gt;99%';
  return Math.round(p * 100) + '%';
}
function pullsOf(c) {
  return Math.max(0, Math.floor((c || 0) / 150));
}
function delta(v, unit) {
  if (v == null || !isFinite(v) || Math.round(v) == 0) return '';
  var up = v > 0;
  return '<span class="dl ' + (up ? 'up' : 'dn') + '">' + (up ? '▲ +' : '▼ −') + N(Math.abs(v)) + '</span> ' + unit;
}
function gradeB(v) {
  var g = grade(v);
  return (
    '<span class="grade ' +
    g[0] +
    '" title="' +
    X('Safety grade: S ≥ 90k, A ≥ 60k, B ≥ 30k, C ≥ 0', 'Hạng an toàn: S ≥ 90k, A ≥ 60k, B ≥ 30k, C ≥ 0') +
    '">' +
    g[1] +
    '</span>'
  );
}
var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fdy(v) {
  var d = dd(v);
  return LANG == 'vi' ? dmy(v) : MONS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
}
function fd(v) {
  var d = dd(v);
  return LANG == 'vi' ? dm(v) : MONS[d.getUTCMonth()] + ' ' + d.getUTCDate();
}
function span(s, e) {
  return X(fd(s) + ', 5:00 – ' + fd(e) + ', 4:59', fd(s) + ' 5:00 → ' + fd(e) + ' 4:59');
}
function until(s, e) {
  var soon = s > TODAY,
    n = soon ? s - TODAY : e - TODAY;
  return (
    '<span class="cdp' +
    (soon ? ' soon' : '') +
    '">' +
    (soon
      ? X('In ' + n + (n == 1 ? ' day' : ' days'), n + ' ngày nữa')
      : X('Ends in ' + n + (n == 1 ? ' day' : ' days'), 'Còn ' + n + ' ngày')) +
    '</span>'
  );
}
/* ===== Companion pass: confidence labels, status strip, stale warning, what's new ===== */
function conf(k, why) {
  var L = k == 'o' ? X('Official', 'Chính thức') : k == 'e' ? X('Estimated', 'Dự kiến') : '?';
  var t =
    why ||
    (k == 'o'
      ? X('Dates announced by the game (from the API)', 'Ngày do game công bố (lấy từ API)')
      : k == 'e'
        ? X('Not announced yet; dates estimated from the JP schedule', 'Chưa công bố; ngày ước tính theo lịch JP')
        : X('No date data', 'Thiếu dữ liệu ngày'));
  return (
    '<span class="cf cf-' +
    k +
    '" title="' +
    esc(t) +
    '" tabindex="0">' +
    (k == 'o' ? '<i>✓</i>' : k == 'e' ? '<i>≈</i>' : '') +
    L +
    '</span>'
  );
}
function srcConf(v) {
  v = String(v || '');
  return v == 'Chính thức'
    ? conf('o')
    : v == 'Dự kiến'
      ? conf('e')
      : conf('q', X('"Nguồn ngày" is empty for this row', 'Dòng này trống cột "Nguồn ngày"'));
}
function inDays(n) {
  return n <= 0 ? X('today', 'hôm nay') : n == 1 ? X('tomorrow', 'ngày mai') : X('in ' + n + ' days', n + ' ngày nữa');
}
function dayBox(d) {
  var x = dd(d);
  return (
    '<div class="dt"><b>' +
    x.getUTCDate() +
    '</b><span>' +
    (LANG == 'vi' ? 'TH' + (x.getUTCMonth() + 1) : MONS[x.getUTCMonth()].toUpperCase()) +
    '</span></div>'
  );
}
function grade(v) {
  return v == null
    ? ['g-c', '?']
    : v >= 90000
      ? ['g-s', 'S']
      : v >= 60000
        ? ['g-a', 'A']
        : v >= 30000
          ? ['g-b', 'B']
          : v >= 0
            ? ['g-c', 'C']
            : ['g-d', 'D'];
}
function umaRemote(id) {
  return GT + 'characters/chara_stand_' + String(id).slice(0, 4) + '_' + id + '.png';
}
function supRemote(id) {
  return GT + 'supports/tex_support_card_' + id + '.png';
}
function cardImg(id, cls, extra, big) {
  if (!id) return '<span class="noimg ' + (cls || '') + '">?</span>';
  if (id < 100000 && !big)
    /* Support ở ô nhỏ: dùng icon vuông 128px của GameTora (đủ cả thẻ), offline thì về ảnh trong Oishi_anh, thu nhỏ trọn khung */
    return (
      '<img class="ss ' +
      (cls || '') +
      '" loading="lazy" src="' +
      GT +
      'supports/support_card_s_' +
      id +
      '.png" data-r="Oishi_anh/' +
      id +
      '.png" data-r2="' +
      supRemote(id) +
      '" onerror="imgFb(this)" alt=""' +
      (extra || '') +
      '>'
    );
  if (big && id < 100000)
    return (
      '<img class="sbig ' +
      (cls || '') +
      '" loading="lazy" src="' +
      supRemote(id) +
      '" data-r="Oishi_anh/' +
      id +
      '.png" onerror="imgFb(this)" alt=""' +
      (extra || '') +
      '>'
    );
  var r = id >= 100000 ? umaRemote(id) : supRemote(id);
  return (
    '<img class="' +
    (big && id < 100000 ? 'sbig ' : '') +
    (cls || '') +
    '" loading="lazy" src="Oishi_anh/' +
    id +
    '.png" data-r="' +
    r +
    '" onerror="imgFb(this)" alt=""' +
    (extra || '') +
    '>'
  );
}

function ucUma(id) {
  var v = typeof UCM != 'undefined' && UCM.U[id];
  if (!v) return null;
  var p = v.split('|');
  return [
    UC + 'umas_layered/base/' + id + '-' + p[0] + '.webp',
    UC + 'umas_layered/foreground/' + id + '-' + (p[1] || p[0]) + '.webp',
  ];
}
function ucSup(id) {
  var v = typeof UCM != 'undefined' && UCM.S[id];
  if (!v) return null;
  return (
    UC + 'support_cards_borderless/' + id + '-' + v + (v.indexOf('.') > 0 && /\.(png|webp|jpg)$/.test(v) ? '' : '.webp')
  );
}
window.lpErr = function (im) {
  var box = im.closest('.lp');
  if (!box) return;
  box.classList.add('nolay');
  var fg = box.querySelector('.fg');
  if (fg) fg.remove();
  im.outerHTML = cardImg(+box.dataset.id);
};
window.saErr = function (im) {
  var box = im.closest('.sa');
  if (!box) return;
  box.classList.add('noart');
  im.outerHTML = cardImg(+box.dataset.id, '', '', true);
};
window.artErr = function (im) {
  var box = im.parentNode,
    g = box.dataset.g;
  if (g && im.src.indexOf('gametora') < 0) {
    im.src = GT + 'en/gacha/img_bnr_gacha_' + g + '.png';
    return;
  }
  var b = M.B.filter(function (x) {
    return x.k == box.dataset.fb;
  })[0];
  box.classList.add('noart');
  box.innerHTML = b ? thumbs(b) : '';
};
var FAV = 'Agnes Digital',
  RMAP = null;
function rarOf(id) {
  if (!id || !M) return '';
  if (!RMAP) {
    RMAP = {};
    M.U.forEach(function (x) {
      RMAP[x.id] = 'u' + (x.c == FAV ? ' fav' : '');
    });
    M.SP.forEach(function (x) {
      RMAP[x.id] = (x.r == 'SR' ? 'sr' : x.r == 'R' ? 'r' : 'ssr') + (x.c == FAV ? ' fav' : '');
    });
  }
  return RMAP[id] || (id >= 100000 ? 'u' : 'ssr');
}
function fr(id, inner, extra) {
  return '<span class="frm ' + rarOf(id) + (extra ? ' ' + extra : '') + '">' + inner + '</span>';
}
window.imgFb = function (im) {
  var d = im.dataset;
  if (d.r && im.src.indexOf(d.r) < 0 && !d.u1) {
    d.u1 = 1;
    im.classList.add('fb');
    im.src = d.r;
  } else if (d.r2 && !d.u2) {
    d.u2 = 1;
    im.classList.add('fb');
    im.src = d.r2;
  } else {
    im.onerror = null;
    var ph = document.createElement('span');
    ph.className = 'noimg ph ' + im.className.replace(/\bfb\b/, '');
    ph.textContent = '?';
    im.replaceWith(ph);
  }
};
var STYPES = [
  ['Speed', '#3aa8ff'],
  ['Stamina', '#ff6b5a'],
  ['Power', '#ffa21f'],
  ['Guts', '#ff5fa2'],
  ['Wit', '#33d395'],
  ['Pal', '#ffc928'],
  ['Group', '#8bd447'],
];
var STYPE_GT = {
  speed: 'Speed',
  stamina: 'Stamina',
  power: 'Power',
  guts: 'Guts',
  intelligence: 'Wit',
  friend: 'Pal',
  group: 'Group',
};
function tyIdx(t) {
  for (var i = 0; i < STYPES.length; i++) if (STYPES[i][0] == t) return i;
  return -1;
}
function tyIco(t, cls) {
  var i = tyIdx(t);
  return i < 0
    ? ''
    : '<img class="' +
        (cls || 'tyi') +
        '" src="' +
        GT +
        'icons/utx_ico_obtain_0' +
        i +
        '.png" alt="' +
        t +
        '" title="' +
        T(t) +
        '" onerror="this.remove()">';
}
var SPT = null;
function lbInner(lb) {
  var h = '';
  for (var i = 0; i < 4; i++) h += '<i' + (i < (lb || 0) ? ' class="on"' : '') + '></i>';
  return h;
}
async function spTypes() {
  /* điền Loại '?' (thẻ JP chưa ra Global) từ GameTora, cache 7 ngày */
  if (SPT) return SPT;
  try {
    var c = JSON.parse(localStorage.getItem('oishi-spt') || 'null');
    if (c && Date.now() - c.t < 7 * 864e5) return (SPT = c.m);
  } catch (e) {}
  try {
    var mf = await fetch('https://gametora.com/data/manifests/umamusume.json').then(function (r) {
      return r.json();
    });
    var j = await fetch('https://gametora.com/data/umamusume/support-cards.' + mf['support-cards'] + '.json').then(
      function (r) {
        return r.json();
      },
    );
    SPT = {};
    j.forEach(function (x) {
      if (STYPE_GT[x.type]) SPT[x.support_id] = STYPE_GT[x.type];
    });
    try {
      localStorage.setItem('oishi-spt', JSON.stringify({ t: Date.now(), m: SPT }));
    } catch (e) {}
  } catch (e) {
    SPT = {};
  }
  return SPT;
}
function spFixTypes() {
  if (
    !M.SP.some(function (x) {
      return tyIdx(x.type) < 0;
    })
  )
    return;
  spTypes().then(function (m) {
    var ch = 0;
    M.SP.forEach(function (x) {
      if (tyIdx(x.type) < 0 && m[x.id]) {
        x.type = m[x.id];
        ch = 1;
      }
    });
    if (ch && PAGE == 'collection') renderColl();
  });
}
function ordn(r) {
  r = +r;
  if (LANG == 'vi') return X('', 'Hạng ') + r;
  var t = r % 100,
    u = r % 10;
  return r + (t > 10 && t < 14 ? 'th' : u == 1 ? 'st' : u == 2 ? 'nd' : u == 3 ? 'rd' : 'th');
}
function umaImg(n) {
  if (!n) return '';
  var id = M.dispId[n] || M.charId[String(n).replace(/\s*\[.*$/, '')];
  return id
    ? fr(id, '<img src="' + cardSrc(id) + '" alt="" onerror="imgFb(this)">', 'rd')
    : '<img alt="" style="visibility:hidden">';
}

/* ===== Ô chọn Uma có gợi ý (Log trên PC và điện thoại) =====
   Thay cho <datalist> (phải gõ đúng tên mới hiện): gõ vài chữ bất kỳ (tên, tên trang phục, biệt danh, chữ viết tắt)
   là hiện danh sách có ảnh; Uma đã có lên trước. Ô nào có list="nhUmaMe" / "nhUmaAll" đều tự dùng ô này.
   Nguồn: window.umaPickSrc(kind) -> [{n, id, own}] ; mặc định lấy từ M.U (dashboard), trang điện thoại tự gán. */
(function () {
  if (typeof document == 'undefined' || window.__umaPick) return;
  window.__umaPick = 1;
  var ALIAS = {
    'special week': 'spe spechan', 'mejiro mcqueen': 'mac macqueen', 'tokai teio': 'teio', 'gold ship': 'golshi', 'symboli rudolf': 'rudolf kaichou kaicho',
    'agnes digital': 'digi digitan', 'agnes tachyon': 'tachyon', 'haru urara': 'urara', 'rice shower': 'rice', 'kitasan black': 'kita kitachan', 'satono diamond': 'dia',
    'smart falcon': 'falco', 'daiwa scarlet': 'scarlet', 'nice nature': 'neichan nature', 'el condor pasa': 'el condor', 'grass wonder': 'grass', 't m opera o': 'opera',
    'mihono bourbon': 'bourbon', 'super creek': 'creek', 'oguri cap': 'oguri', 'silence suzuka': 'suzuka', 'maruzensky': 'maru', 'manhattan cafe': 'cafe',
    'seiun sky': 'unsuke sky', 'king halo': 'king', 'twin turbo': 'turbo', 'matikanefukukitaru': 'fuku fukukitaru', 'curren chan': 'curren', 'air groove': 'groove',
  };
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function subseq(q, s) {
    for (var i = 0, j = 0; i < s.length && j < q.length; i++) if (s[i] == q[j]) j++;
    return j == q.length;
  }
  function defSrc() {
    var M_ = typeof M != 'undefined' ? M : null;
    return M_ && M_.U ? M_.U.map(function (u) { return { n: u.n, id: u.id, own: !!u.own }; }) : [];
  }
  var cache = {}, box = null, cur = null, items = [], hi = 0;
  function list(kind) {
    var src = (window.umaPickSrc || defSrc)(kind) || [];
    if (kind == 'me') src = src.filter(function (u) { return u.own; });
    var key = kind + '|' + src.length + '|' + (src[0] && src[0].n);
    if (cache.k != key)
      cache = {
        k: key,
        v: src.map(function (u) {
          var c = String(u.n).replace(/\s*\[.*$/, ''), o = (String(u.n).match(/\[(.*)\]/) || [])[1] || '';
          var k = norm(c) + ' ' + norm(o) + ' ' + (ALIAS[norm(c)] || '');
          return { n: u.n, id: u.id, own: u.own, c: c, o: o, k: k.trim(), ini: k.split(' ').map(function (w) { return w[0] || ''; }).join('') };
        }),
      };
    return cache.v;
  }
  function score(q, it) {
    if (!q) return it.own ? 2 : 1;
    var words = it.k.split(' '), s = 0, flat = it.k.replace(/ /g, '');
    var qt = q.split(' ');
    for (var i = 0; i < qt.length; i++) {
      var t = qt[i];
      if (words.some(function (w) { return w.indexOf(t) == 0; })) s += 4;
      else if (it.k.indexOf(t) >= 0) s += 3;
      else if (t.length >= 2 && it.ini.indexOf(t) == 0) s += 3;
      else if (t.length >= 3 && subseq(t, flat)) s += 1;
      else return 0;
    }
    if (it.k.indexOf(q) == 0) s += 2;
    return s + (it.own ? 0.5 : 0);
  }
  function esc_(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function img(id) {
    return id ? 'https://gametora.com/images/umamusume/characters/chara_stand_' + String(id).slice(0, 4) + '_' + id + '.png' : '';
  }
  function place() {
    if (!box || !cur) return;
    var r = cur.getBoundingClientRect(), w = Math.max(r.width, 260), vh = window.innerHeight;
    var below = vh - r.bottom - 8, up = below < 200 && r.top > below;
    box.style.width = Math.min(w, window.innerWidth - 16) + 'px';
    box.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    box.style.maxHeight = Math.max(150, Math.min(300, (up ? r.top : below) - 8)) + 'px';
    box.style.top = up ? '' : r.bottom + 4 + 'px';
    box.style.bottom = up ? vh - r.top + 4 + 'px' : '';
  }
  function show() {
    if (!cur) return;
    var q = norm(cur.value), all = list(cur.dataset.umaKind);
    items = all
      .map(function (it) { return [score(q, it), it]; })
      .filter(function (x) { return x[0] > 0; });
    /* khớp đầu chữ / chuỗi con thì bỏ các kết quả chỉ khớp lỏng (ký tự rải rác) */
    var top = items.reduce(function (m, x) { return Math.max(m, x[0]); }, 0);
    items = items
      .filter(function (x) { return top < 3 || x[0] >= 3; })
      .sort(function (a, b) { return b[0] - a[0] || (a[1].n < b[1].n ? -1 : 1); })
      .slice(0, 40)
      .map(function (x) { return x[1]; });
    if (!box) {
      box = document.createElement('div');
      box.id = 'umaPick';
      box.setAttribute('role', 'listbox');
      document.body.appendChild(box);
      box.addEventListener('mousedown', function (e) { e.preventDefault(); });
      box.addEventListener('click', function (e) {
        var o = e.target.closest('[data-i]');
        if (o) pick(+o.dataset.i);
      });
    }
    hi = 0;
    box.innerHTML = items.length
      ? items.map(function (it, i) {
          return '<div class="up-o' + (i == hi ? ' on' : '') + '" role="option" data-i="' + i + '"><span class="up-i">' + (it.id ? '<img src="' + img(it.id) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : '') + '</span><span class="up-t"><b>' + esc_(it.c) + '</b>' + (it.o ? '<small>' + esc_(it.o) + '</small>' : '') + '</span>' + (it.own && cur.dataset.umaKind != 'me' ? '<i class="up-own">✓</i>' : '') + '</div>';
        }).join('')
      : '<div class="up-no">' + (all.length ? 'No match' : 'No Uma list yet') + '</div>';
    box.hidden = false;
    place();
  }
  function hide() {
    if (box) box.hidden = true;
  }
  function pick(i) {
    var it = items[i];
    if (!it || !cur) return;
    cur.value = it.n;
    cur.dispatchEvent(new Event('input', { bubbles: true }));
    cur.dispatchEvent(new Event('change', { bubbles: true }));
    hide();
  }
  function mark() {
    [].forEach.call(box.querySelectorAll('.up-o'), function (o, i) { o.classList.toggle('on', i == hi); });
    var o = box.querySelector('.up-o.on');
    if (o) o.scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('focusin', function (e) {
    var t = e.target, l = t && t.getAttribute && t.getAttribute('list');
    if (l == 'nhUmaMe' || l == 'nhUmaAll') {
      t.dataset.umaKind = l == 'nhUmaMe' ? 'me' : 'all';
      t.removeAttribute('list');
      t.setAttribute('autocomplete', 'off');
    }
    if (t && t.dataset && t.dataset.umaKind) {
      cur = t;
      show();
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target == cur && e.isTrusted) show();
  });
  document.addEventListener('focusout', function (e) {
    if (e.target == cur) setTimeout(function () { if (document.activeElement != cur) { hide(); cur = null; } }, 120);
  });
  document.addEventListener('keydown', function (e) {
    if (e.target != cur || !box || box.hidden) return;
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
      e.preventDefault();
      hi = Math.max(0, Math.min(items.length - 1, hi + (e.key == 'ArrowDown' ? 1 : -1)));
      mark();
    } else if (e.key == 'Enter' && items.length && norm(cur.value) != norm(items[hi].n)) {
      e.preventDefault();
      pick(hi);
    } else if (e.key == 'Escape') hide();
  });
  window.addEventListener('scroll', function () { if (box && !box.hidden) place(); }, true);
  window.addEventListener('resize', function () { if (box && !box.hidden) place(); });
})();

/* ===== Sân khấu kiểu winning live: ảnh 3D toàn thân chính thức theo từng trang phục (GameTora render, 768x1024), chân chạm sàn =====
   Mọi ảnh render cùng khung: đầu tai ở y=62, bàn chân ở y=962 trên 1024 -> CSS kéo ảnh xuống 62/900 chiều cao hình để chân chạm sàn.
   (Chibi trong game chỉ 256px nên bị mờ; người dùng chọn ảnh 3D ngày 14/12.)
   Lỗi ảnh -> ảnh bán thân (cardSrc) cũng đặt sát sàn. Chỉ dùng trên PC. */
function chibiSrc(id) {
  return 'https://media.gametora.com/umamusume/characters/render/trainee/idle/' + id + '.png';
}
window.chibiFb = function (im) {
  im.onerror = function () {
    this.onerror = null;
    this.style.visibility = 'hidden';
  };
  var f = im.closest('.sg-f');
  if (f) f.classList.add('bust');
  im.src = cardSrc(+im.dataset.id);
};
/* f = {id (card id trang phục), cap (html dưới chân), tip, attr, win (dáng cười)} */
function stageFig(f, cls) {
  return (
    '<figure class="sg-f ' + (cls || '') + '"' + (f.attr || '') + (f.tip ? ' title="' + esc(f.tip) + '"' : '') + '>' +
    '<div class="sg-im"><img alt="" decoding="async" data-id="' + f.id + '" src="' + chibiSrc(f.id, f.win) + '" onerror="chibiFb(this)"></div>' +
    '<figcaption>' + f.cap + '</figcaption></figure>'
  );
}
/* xếp như winning live: hạng 1 ở giữa, hạng 2 bên trái, hạng 3 bên phải, rồi xen kẽ ra ngoài */
function stageOrder(list) {
  var L = [],
    R = [];
  list.slice(1).forEach(function (f, i) {
    (i % 2 ? R : L).push(f);
  });
  return L.reverse().concat(list.length ? [list[0]] : [], R);
}
