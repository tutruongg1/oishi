/* Trang Collection: album Uma/Support, bộ lọc sở hữu, loại thẻ, năng lực. */
'use strict';

var svState = { k: 'U', o: 'all', q: '', t: 'all', ap: {}, th: 'A' };
var APT_G = [
    ['surf', ['Turf', 'Dirt'], ['Surface', 'Mặt sân']],
    ['dist', ['Sprint', 'Mile', 'Medium', 'Long'], ['Distance', 'Cự ly']],
    ['sty', ['Front', 'Pace', 'Late', 'End'], ['Style', 'Chiến thuật']],
  ],
  APT_R = { S: 8, A: 7, B: 6, C: 5, D: 4, E: 3, F: 2, G: 1 };
function aptOk(x) {
  var t = APT_R[svState.th];
  for (var g in svState.ap) {
    var k = svState.ap[g];
    if (k && !(x.apt && APT_R[x.apt[k]] >= t)) return false;
  }
  return true;
}
function aptKeys() {
  return Object.keys(svState.ap)
    .map(function (g) {
      return svState.ap[g];
    })
    .filter(Boolean);
}
function renderColl() {
  spFixTypes();
  var uo = M.U.filter(function (x) {
      return x.own;
    }).length,
    ssr = M.SP.filter(function (x) {
      return x.r == 'SSR';
    }),
    so = ssr.filter(function (x) {
      return x.own;
    }).length,
    mlb = ssr.filter(function (x) {
      return x.lb == 4;
    }).length,
    ex = ssr.filter(function (x) {
      return x.src != 'Gacha';
    }),
    exo = ex.filter(function (x) {
      return x.own;
    }).length;
  $('svStats').innerHTML = [
    [X('Uma owned', 'Uma đã có'), uo, M.U.length],
    [X('SSR supports owned', 'Support SSR đã có'), so, ssr.length],
    [X('Non-gacha SSR', 'SSR ngoài gacha'), exo, ex.length],
    ['SSR MLB', mlb, ssr.length],
    [
      X('Completion', 'Tỉ lệ hoàn thành'),
      Math.round(((uo + so) / Math.max(1, M.U.length + ssr.length)) * 100) + '%',
      '',
    ],
  ]
    .map(function (c) {
      return (
        '<div class="cstat"><div class="k">' +
        c[0] +
        '</div><div class="v num">' +
        c[1] +
        (c[2] !== '' ? '<small> / ' + c[2] + '</small>' : '') +
        '</div></div>'
      );
    })
    .join('');
  $('svCntU').textContent = uo + '/' + M.U.length;
  $('svCntS').textContent =
    M.SP.filter(function (x) {
      return x.own;
    }).length +
    '/' +
    M.SP.length;
  [].forEach.call($('svKind').children, function (b) {
    b.classList.toggle('on', b.dataset.k == svState.k);
  });
  $('svQ').placeholder = X('Search name or ID', 'Tìm tên hoặc ID');
  var S = svState.k == 'S';
  if (S) {
    var tc = {};
    M.SP.forEach(function (x) {
      tc[x.type] = (tc[x.type] || 0) + 1;
    });
    $('svType').innerHTML =
      '<button data-t="all"' +
      (svState.t == 'all' ? ' class="on"' : '') +
      '>' +
      X('All types', 'Tất cả loại') +
      '</button>' +
      STYPES.map(function (y) {
        return (
          '<button data-t="' +
          y[0] +
          '"' +
          (svState.t == y[0] ? ' class="on"' : '') +
          '>' +
          tyIco(y[0], '') +
          T(y[0]) +
          ' <small>' +
          (tc[y[0]] || 0) +
          '</small></button>'
        );
      }).join('');
    $('svType').hidden = false;
  } else $('svType').hidden = true;
  $('svApt').style.display = S ? 'none' : '';
  if (!S)
    $('svApt').innerHTML =
      APT_G.map(function (g) {
        return (
          '<div class="apg"><span class="k">' +
          X(g[2][0], g[2][1]) +
          '</span>' +
          g[1]
            .map(function (k) {
              return (
                '<button data-g="' +
                g[0] +
                '" data-a="' +
                k +
                '"' +
                (svState.ap[g[0]] == k ? ' class="on"' : '') +
                '>' +
                (g[0] == 'sty' ? '<span class="rsd s' + (g[1].indexOf(k) + 1) + '"></span>' : '') +
                k +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        );
      }).join('') +
      '<div class="apg"><span class="k">' +
      X('At least', 'Tối thiểu') +
      '</span>' +
      ['A', 'B']
        .map(function (t) {
          return '<button data-th="' + t + '"' + (svState.th == t ? ' class="on"' : '') + '>' + t + '</button>';
        })
        .join('') +
      (aptKeys().length ? '<button class="apclr" data-clr="1">' + X('Clear', 'Bỏ lọc') + '</button>' : '') +
      '</div>';
  var q = svState.q.toLowerCase(),
    list = (S ? M.SP : M.U)
      .filter(function (x) {
        if (svState.o != 'all' && String(x.own) != svState.o) return false;
        if (S && svState.t != 'all' && x.type != svState.t) return false;
        if (!S && !aptOk(x)) return false;
        return !q || (x.n + ' ' + x.id).toLowerCase().indexOf(q) >= 0;
      })
      .sort(function (a, b) {
        return (b.gl || 0) - (a.gl || 0) || b.id - a.id;
      });
  $('svSum').textContent = list.length + X(list.length == 1 ? ' card' : ' cards', ' thẻ');
  var it = function (x) {
    return (
      '<div class="it' +
      (x.own ? '' : ' no') +
      '" title="' +
      esc(x.n) +
      (x.type ? ' · ' + esc(T(x.type)) : '') +
      '">' +
      (x.own ? '<span class="own">' + X('Owned', 'Có') + '</span>' : '') +
      fr(
        x.id,
        cardImg(x.id) + (S && x.src && x.src != 'Gacha' ? '<span class="srcb">' + esc(T(x.src)) + '</span>' : ''),
      ) +
      (S ? tyIco(x.type, 'tyb') : '') +
      '<div class="nm">' +
      esc(x.c) +
      '</div>' +
      (!S && aptKeys().length && x.apt
        ? '<div class="apl">' +
          aptKeys()
            .map(function (k) {
              return '<span class="g' + x.apt[k] + '">' + k + ' <b>' + x.apt[k] + '</b></span>';
            })
            .join('') +
          '</div>'
        : '') +
      (S
        ? '<div class="ft">' +
          (x.own ? '<span class="lbd" title="LB ' + (x.lb || 0) + '/4">' + lbInner(x.lb) + '</span>' : '') +
          '</div>'
        : '') +
      '</div>'
    );
  };
  if (!list.length) {
    $('svOut').innerHTML =
      '<p class="mut" style="text-align:center">' +
      X('No cards match this filter.', 'Không có thẻ nào khớp bộ lọc.') +
      '</p>';
    return;
  }
  if (S) {
    var grp = STYPES.map(function (y) {
        return [
          y,
          list.filter(function (x) {
            return x.type == y[0];
          }),
        ];
      }),
      oth = list.filter(function (x) {
        return tyIdx(x.type) < 0;
      });
    if (oth.length) grp.push([['?', '#8b8f9a'], oth]);
    $('svOut').innerHTML = grp
      .filter(function (g) {
        return g[1].length;
      })
      .map(function (g) {
        var o = g[1].filter(function (x) {
          return x.own;
        }).length;
        return (
          '<div class="tygrp" style="--tc:' +
          g[0][1] +
          '"><h4>' +
          tyIco(g[0][0], '') +
          '<span>' +
          (g[0][0] == '?' ? X('Unknown type', 'Chưa rõ loại') : T(g[0][0])) +
          '</span><small>' +
          o +
          ' / ' +
          g[1].length +
          '</small><span class="bar"><i style="width:' +
          Math.round((o / g[1].length) * 100) +
          '%"></i></span></h4><div class="alb">' +
          g[1].map(it).join('') +
          '</div></div>'
        );
      })
      .join('');
  } else
    $('svOut').innerHTML =
      '<div class="alb">' +
      list.slice(0, 240).map(it).join('') +
      '</div>' +
      (list.length > 240
        ? '<p class="mut" style="text-align:center">' +
          X('Showing the first 240, filter to see more.', 'Chỉ hiện 240 thẻ đầu, hãy lọc thêm.') +
          '</p>'
        : '');
}
