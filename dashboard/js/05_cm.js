/* Trang CM: CM kế tiếp (lịch 5 mốc), Hall of Fame với danh hiệu như trong game. */
'use strict';

function renderCM() {
  var nc = M.nextCM,
    sc = cmSched(nc);
  if (sc) {
    var LB = [
      X('Registration opens', 'Mở đăng ký'),
      'Round 1',
      'Round 2',
      X('Finals registration closes', 'Đóng đăng ký Finals'),
      'Finals',
    ];
    sc.forEach(function (x, i) {
      x[0] = LB[i];
    });
  }
  if (!sc) {
    $('cm').innerHTML = '<p class="mut">' + X('No upcoming Champions Meeting.', 'Chưa có CM sắp tới.') + '</p>';
    return;
  }
  var now = nowVN(),
    nx = -1;
  sc.forEach(function (x, i) {
    if (nx < 0 && x[1] > now) nx = i;
  });
  var dn = nx < 0 ? 4 : nx - 1,
    fill = dn < 0 ? 0 : (dn / 4) * 80;
  var dir =
    nc['Hướng'] == 'Right'
      ? X('Right-handed', 'Chiều phải')
      : nc['Hướng'] == 'Left'
        ? X('Left-handed', 'Chiều trái')
        : nc['Hướng'];
  var F = [
    [X('Racecourse', 'Trường đua'), nc['Trường đua']],
    [X('Surface', 'Mặt sân'), nc['Mặt sân']],
    [X('Distance', 'Cự ly'), [nc['Cự ly'], nc['Mét'] ? N(nc['Mét']) + 'm' : ''].filter(Boolean).join(' · ')],
    [X('Direction', 'Hướng chạy'), dir],
    [X('Season', 'Mùa'), nc['Mùa']],
    [X('Weather', 'Thời tiết'), nc['Thời tiết']],
    [X('Ground', 'Mặt đất'), nc['Mặt đất']],
    [X('Your rank target', 'Hạng mục tiêu'), D.ranks.CM],
  ].filter(function (f) {
    return f[1] != null && f[1] !== '';
  });
  $('cm').innerHTML =
    '<div class="cmtop"><div class="cmcov"><img alt="" src="' +
    UC +
    'champions_meetings/cm-' +
    nc['CM'] +
    '.png" onerror="this.remove()"><div class="o"><b>Champions Meeting ' +
    nc['CM'] +
    ' · ' +
    esc(nc['Cup'] || '') +
    '</b><span>' +
    fd(num(nc['Bắt đầu (Global)'])) +
    ' – ' +
    fdy(num(nc['Kết thúc (Global)'])) +
    '</span></div></div>' +
    '<div class="cmf">' +
    F.map(function (f) {
      return '<div><small>' + f[0] + '</small><b>' + esc(V(f[1])) + '</b></div>';
    }).join('') +
    '</div></div>' +
    '<div class="stp"><i class="bar" style="width:' +
    fill +
    '%"></i>' +
    sc
      .map(function (x, i) {
        var d = x[1] <= now;
        return (
          '<div class="s' +
          (d ? ' done' : '') +
          (i == nx ? ' nx' : '') +
          '"><span class="dt">' +
          (d ? '✓' : i + 1) +
          '</span><span class="k">' +
          x[0] +
          '</span><b>' +
          (LANG == 'vi' ? dmhm(x[1]) : fd(Math.floor(x[1] + 1e-9)) + ', ' + hm(x[1]).replace(/^0/, '')) +
          '</b><span class="c">' +
          (d ? X('Done', 'Đã qua') : cmLeft(x[1])) +
          '</span></div>'
        );
      })
      .join('') +
    '</div>' +
    '<p class="mut" style="margin:10px 0 0">' +
    X('Rank', 'Hạng') +
    ': CM ' +
    esc(D.ranks.CM || '—') +
    ' · LoH ' +
    esc(D.ranks.LoH || '—') +
    '</p>';
}
var TIER_NM = {
  plat: ['Platinum', 'Bạch kim'],
  gold: ['Gold', 'Vàng'],
  silver: ['Silver', 'Bạc'],
  bronze: ['Bronze', 'Đồng'],
};
function cupKey(c) {
  var m = String(c || '').match(/^(\w+)/);
  return m ? m[1] : '';
}
/* Tier rules = the game's finals rewards: Graded A 1st/2nd/3rd = Platinum/Gold/Silver, Graded B = Gold/Silver/Bronze, Open = Silver/Bronze */
function cmTitleTier(c) {
  if (!c.r) return 'up';
  var r = +c.r;
  if (c.g == 'A') return ['plat', 'gold', 'silver'][r - 1] || 'part';
  if (c.g == 'B') return ['gold', 'silver', 'bronze'][r - 1] || 'part';
  if (c.g == 'Open') return r == 1 ? 'silver' : r <= 3 ? 'bronze' : 'part';
  return 'part';
}
function titlePlate(c, star) {
  var t = cmTitleTier(c),
    k = cupKey(c.cup),
    md = CM_MED[k],
    nm = TIER_NM[t];
  var txt = esc(k ? k + ' Cup' : c.cup) + (nm ? ' ' + X(nm[0], nm[1]) : '') + (star ? ' ★' : '');
  return (
    '<span class="ttl t-' +
    t +
    '">' +
    (md ? '<img class="md" alt="" src="' + md + '">' : '<span class="md"></span>') +
    '<span class="tx">' +
    txt +
    '</span></span>'
  );
}
function tierChip(t, n, lb) {
  return (
    '<span class="tc"><span class="ttl t-' +
    t +
    ' chip"><span class="tx">' +
    lb +
    '</span></span><b>' +
    n +
    '</b></span>'
  );
}
var hofSel = null;
function hofCard(c, star) {
  var rk = !c.r
    ? ['', X('Upcoming', 'Sắp diễn ra')]
    : c.g == 'A'
      ? c.r == 1
        ? ['g1', X('Champion', 'Vô địch')]
        : c.r == 2
          ? ['g2', X('2nd · A Finals', 'Hạng 2 · A Finals')]
          : c.r == 3
            ? ['g3', X('3rd · A Finals', 'Hạng 3 · A Finals')]
            : ['', 'A Finals']
      : c.g == 'Open'
        ? ['', 'Open League ' + (c.r || '')]
        : c.g
          ? [
              '',
              X(
                'Group ' + c.g + ' · ' + c.r + (c.r == 1 ? 'st' : c.r == 2 ? 'nd' : c.r == 3 ? 'rd' : 'th'),
                'Nhóm ' + c.g + ' · hạng ' + c.r,
              ),
            ]
          : ['', '—'];
  var me = c.o1 == 'Me' ? c.w1 : c.w2,
    op = c.o1 == 'Me' ? null : c.w1;
  return (
    '<article class="hc' +
    (rk[0] == 'g1' ? ' win' : '') +
    '"><div class="cv"><img loading="lazy" alt="" src="' +
    UC +
    'champions_meetings/cm-' +
    c.id +
    '.png" onerror="this.remove()"><span class="rk ' +
    rk[0] +
    '">' +
    rk[1] +
    '</span><span class="no">CM ' +
    c.id +
    '</span></div><div class="bd">' +
    (c.r ? '<div class="tpl">' + titlePlate(c, star) + '</div>' : '') +
    '<div class="tt">' +
    esc(c.cup) +
    '</div><div class="co">' +
    esc([c.tr, c.surf, c.dist].filter(Boolean).join(' · ')) +
    (c.s ? ' · ' + fdy(c.s) : '') +
    '</div>' +
    (me
      ? '<div class="um">' +
        umaImg(me) +
        '<div><small>' +
        X('Your Uma', 'Uma của bạn') +
        '</small>' +
        esc(me) +
        '</div></div>'
      : '') +
    (op
      ? '<div class="um">' +
        umaImg(op) +
        '<div><small>' +
        X('Winner', 'Về nhất') +
        '</small>' +
        esc(op) +
        '</div></div>'
      : '') +
    (c.m ? '<div class="nt">' + esc(c.m) + '</div>' : '') +
    '</div></article>'
  );
}
function renderHof() {
  var C = M.CMS.filter(function (c) {
    return c.r || c.m || (num(c.e) != null && c.e >= TODAY);
  });
  if (!C.length) {
    $('hof').innerHTML =
      '<p class="mut">' +
      X('No CM results yet.', 'Chưa có kết quả CM.') +
      '</p>';
    $('hofSum').textContent = '';
    return;
  }
  var done = C.filter(function (c) {
      return c.r;
    }),
    cnt = { plat: 0, gold: 0, silver: 0, bronze: 0 },
    seen = {},
    star = {};
  done
    .slice()
    .sort(function (a, b) {
      return a.id - b.id;
    })
    .forEach(function (c) {
      var t = cmTitleTier(c);
      if (cnt[t] == null) return;
      cnt[t]++;
      var key = cupKey(c.cup) + '|' + t;
      seen[key] = (seen[key] || 0) + 1;
      if (seen[key] > 1) star[c.id] = 1;
    });
  $('hofSum').textContent = X(
    done.length +
      ' seasons · ' +
      done.filter(function (c) {
        return c.g == 'A';
      }).length +
      ' A Finals',
    done.length +
      ' mùa · ' +
      done.filter(function (c) {
        return c.g == 'A';
      }).length +
      ' lần A Finals',
  );
  var yrs = {},
    order = [];
  C.forEach(function (c) {
    var y = c.s ? dd(c.s).getUTCFullYear() : '—';
    if (!yrs[y]) {
      yrs[y] = [];
      order.push(y);
    }
    yrs[y].push(c);
  });
  order.reverse();
  if (
    hofSel == null ||
    !C.some(function (c) {
      return c.id == hofSel;
    })
  )
    hofSel = (done[done.length - 1] || C[0]).id;
  var head =
    '<div class="cabhd">' +
    ['plat', 'gold', 'silver', 'bronze']
      .map(function (t) {
        return tierChip(t, cnt[t], X(TIER_NM[t][0], TIER_NM[t][1]));
      })
      .join('') +
    '</div>';
  var sel = C.filter(function (c) {
    return c.id == hofSel;
  })[0];
  $('hof').innerHTML =
    '<div class="cab">' +
    head +
    order
      .map(function (y) {
        return (
          '<div class="shelf"><div class="yr">' +
          y +
          '</div><div class="row">' +
          yrs[y]
            .slice()
            .reverse()
            .map(function (c) {
              var lb = !c.r
                ? X('Upcoming', 'Sắp diễn ra')
                : (c.g == 'A'
                    ? 'A Finals'
                    : c.g == 'Open'
                      ? 'Open League'
                      : c.g
                        ? X('Group ' + c.g, 'Nhóm ' + c.g)
                        : '') +
                  ' · ' +
                  ordn(c.r);
              return (
                '<button class="tro' +
                (hofSel == c.id ? ' sel' : '') +
                '" data-id="' +
                c.id +
                '">' +
                titlePlate(c, star[c.id]) +
                '<span class="cap"><b>CM ' +
                c.id +
                '</b> · ' +
                lb +
                (RACES[c.id] ? '<i class="rpdot" title="' + X('Replay available', 'Có replay') + '">▶</i>' : '') +
                '</span></button>'
              );
            })
            .join('') +
          '</div></div>'
        );
      })
      .join('') +
    '</div><div class="cabdet' +
    (sel && RACES[sel.id] ? ' wide' : '') +
    '">' +
    hofCard(sel, star[sel.id]) +
    (sel ? rpMoment(sel) : '') +
    '</div>';
  rpBar();
  rpInit();
  rpChartInit();
  renderCmAn();
}
