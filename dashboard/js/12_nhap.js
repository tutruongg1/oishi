/* Nhập liệu nhanh (kiểu carat calc): số dư hôm nay + Pull/Bỏ qua cho banner + lượt thực tế.
   Dữ liệu nhập lưu ở file nhap.json trong repo GitHub của trang điện thoại (dùng chung token với nút
   đồng bộ điện thoại). Quy tắc: cái gì đã có trong nhap.json thì thắng bản nền (oishi_nen.json).
   File này nạp TRƯỚC 11_app.js. */
'use strict';

var NH_KEY = 'oishi-nhap',
  NH_FILE = 'nhap.json';
var NH = { v: 1, sodu: [], pull: [], sel: [], pvp: [], team: [], cfg: [] },
  NH_st = 'idle', // idle | wait | sync | ok | err | notoken
  NH_err = '',
  NH_tmr = null;

/* ---------- lưu trên máy ---------- */
function nhLocal() {
  try {
    var o = JSON.parse(localStorage.getItem(NH_KEY) || 'null');
    if (o && o.v)
      NH = { v: 1, sodu: o.sodu || [], pull: o.pull || [], sel: o.sel || [], pvp: o.pvp || [], team: o.team || [], cfg: o.cfg || [], dirty: !!o.dirty };
  } catch (e) {}
}
function nhKeep() {
  try {
    localStorage.setItem(NH_KEY, JSON.stringify(NH));
  } catch (e) {}
}

/* ---------- gộp 2 bản: mỗi dòng giữ bản có thời điểm (at) mới hơn ---------- */
function nhMerge(a, b) {
  function mg(x, y, key) {
    var m = {};
    (x || []).concat(y || []).forEach(function (r) {
      var k = key(r);
      if (!m[k] || String(r.at || '') > String(m[k].at || '')) m[k] = r;
    });
    return Object.keys(m).map(function (k) {
      return m[k];
    });
  }
  var s = mg(a.sodu, b.sodu, function (r) {
    return r.d;
  }).sort(function (p, q) {
    return p.d < q.d ? -1 : 1;
  });
  var p = mg(a.pull, b.pull, function (r) {
    return r.id + '|' + r.loai;
  }).sort(function (x, y) {
    return x.id - y.id || (x.loai < y.loai ? 1 : -1);
  });
  var se = mg(a.sel, b.sel, function (r) {
    return r.k;
  }).sort(function (x, y) {
    return x.k < y.k ? -1 : 1;
  });
  var byK = function (r) {
    return r.k;
  };
  /* v4.0: cfg = Cài đặt / Hằng số sửa ở tab Settings (khoá "S:Tên" / "C:Tên") */
  return { v: 1, sodu: s, pull: p, sel: se, pvp: mg(a.pvp, b.pvp, byK), team: mg(a.team, b.team, byK), cfg: mg(a.cfg, b.cfg, byK).sort(function (x, y) { return x.k < y.k ? -1 : 1; }) };
}

/* repo công khai: không bao giờ gửi chữ tự do (ghi chú g). Ghi chú nằm ở nhap_rieng.json trên máy */
function nhPublic(o) {
  return Object.assign({}, o, {
    sodu: (o.sodu || []).map(function (r) {
      var c = Object.assign({}, r);
      delete c.g;
      return c;
    }),
  });
}

/* ---------- GitHub ---------- */
function nhUrl(cf) {
  return 'https://api.github.com/repos/' + cf.repo + '/contents/' + NH_FILE;
}
async function nhGet(cf) {
  var h = { Accept: 'application/vnd.github+json' };
  if (cf.token) h.Authorization = 'Bearer ' + cf.token;
  var r = await fetch(nhUrl(cf) + '?ref=' + encodeURIComponent(cf.branch) + '&t=' + Date.now(), {
    headers: h,
    cache: 'no-store',
  });
  if (r.status === 404) return { sha: null, data: { v: 1, sodu: [], pull: [], sel: [], pvp: [], team: [], cfg: [] } };
  if ((r.status === 401 || r.status === 403) && cf.token) {
    nhBadTok(cf);
    throw new Error('token');
  }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  var j = await r.json();
  return { sha: j.sha, data: JSON.parse(b64dec(j.content) || '{}') };
}
async function nhPull() {
  var cf = ghConf();
  try {
    var g = await nhGet(cf);
    var dirty = NH.dirty,
      before = JSON.stringify([NH.sodu, NH.pull, NH.sel, NH.pvp, NH.team, NH.cfg]);
    NH = nhMerge(g.data, NH);
    NH.dirty = dirty;
    nhKeep();
    if (dirty) nhPush();
    else nhStatus('ok');
    if (before != JSON.stringify([NH.sodu, NH.pull, NH.sel, NH.pvp, NH.team, NH.cfg])) return nhRefresh();
  } catch (e) {
    if (NH_st != 'badtoken') nhStatus('err', e.message);
  }
  nhRender();
}
async function nhPush() {
  var cf = ghConf();
  if (!cf.token) return nhStatus('notoken');
  nhStatus('sync');
  for (var tries = 0; tries < 3; tries++) {
    try {
      var g = await nhGet(cf);
      var out = nhMerge(g.data, NH);
      out = nhPublic(out);
      var body = {
        message: 'Oishi: nhập liệu ' + isoT(Date.now()),
        content: b64enc(JSON.stringify(out, null, 1)),
        branch: cf.branch,
      };
      if (g.sha) body.sha = g.sha;
      var r = await fetch(nhUrl(cf), {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + cf.token, Accept: 'application/vnd.github+json' },
        body: JSON.stringify(body),
      });
      if (r.status === 409 || r.status === 422) continue; /* có máy khác vừa ghi: đọc lại rồi gộp */
      if (r.status === 401 || r.status === 403) return nhBadTok(cf);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      NH = out;
      NH.dirty = false;
      nhKeep();
      nhStatus('ok');
      nhRefresh();
      if (typeof phoneSyncSoon == 'function') phoneSyncSoon(6000); /* trang điện thoại theo kịp */
      return;
    } catch (e) {
      if (NH_st == 'badtoken') return;
      return nhStatus('err', e.message);
    }
  }
  nhStatus('err', 'conflict');
}
/* GitHub từ chối token (hết hạn, bị thu hồi, thiếu quyền): xoá token và nói rõ lý do */
function nhBadTok(cf) {
  cf.token = '';
  localStorage.setItem(GH_KEY, JSON.stringify(cf));
  nhStatus('badtoken');
}
function nhQueue() {
  NH.dirty = true;
  nhKeep();
  nhStatus('wait');
  clearTimeout(NH_tmr);
  NH_tmr = setTimeout(nhPush, 1500); /* gom nhiều lần bấm thành 1 lần đẩy */
  nhRefresh();
}
function nhStatus(s, err) {
  NH_st = s;
  NH_err = err || '';
  var b = document.getElementById('btnLog');
  if (b) b.dataset.st = s;
  var t = document.getElementById('nhSync');
  if (t) t.innerHTML = nhStatusTxt();
}
function nhStatusTxt() {
  switch (NH_st) {
    case 'wait':
    case 'sync':
      return '<span class="nhs w">' + X('Saving…', 'Đang lưu…') + '</span>';
    case 'ok':
      return '<span class="nhs ok">' + X('Saved to GitHub', 'Đã lưu lên GitHub') + '</span>';
    case 'notoken':
      return (
        '<span class="nhs bad">' +
        X('Saved on this device only. ', 'Mới lưu trên máy này. ') +
        '<a href="#" data-nh="tok">' +
        X('Add GitHub token', 'Nhập token GitHub') +
        '</a></span>'
      );
    case 'badtoken':
      return (
        '<span class="nhs bad">' +
        X('GitHub refused the token (expired or missing permission). Saved on this device only. ', 'GitHub từ chối token (hết hạn hoặc thiếu quyền). Mới lưu trên máy này. ') +
        '<a href="#" data-nh="tok">' +
        X('Enter a new token', 'Nhập token mới') +
        '</a></span>'
      );
    case 'err':
      return (
        '<span class="nhs bad">' +
        X('Not synced (', 'Chưa đồng bộ (') +
        esc(NH_err) +
        '). <a href="#" data-nh="retry">' +
        X('Retry', 'Thử lại') +
        '</a></span>'
      );
  }
  return '';
}

/* ---------- dữ liệu hiệu lực = nhap.json đè lên bản nền ---------- */
function nhPullOf(b) {
  var loai = b.t == 'U' ? 'Uma' : 'Support';
  return (
    NH.pull.filter(function (r) {
      return r.id == b.id && r.loai == loai;
    })[0] || null
  );
}
function nhXlRow(b) {
  var loai = b.t == 'U' ? 'Uma' : 'Support';
  return (
    (D ? D.tblBanner : []).filter(function (r) {
      return r['Banner ID'] == b.id && r['Loại thẻ'] == loai;
    })[0] || {}
  );
}
function nhIsPull(b) {
  var w = nhPullOf(b);
  return w && w.p ? w.p == 'Pull' : b.pull;
}
function nhActual(b) {
  var w = nhPullOf(b);
  if (w) return w.n == null ? null : w.n;
  return num(nhXlRow(b)['Lượt thực tế']);
}
/* đã vào Excel chưa: so với bản Excel đang mở */
function nhPullInXl(w, b) {
  var x = nhXlRow(b);
  var xp = x['Nên pull?'] == 'Pull' ? 'Pull' : 'Không';
  var xn = num(x['Lượt thực tế']);
  return (w.p || xp) == xp && (w.n == null ? xn == null : xn == w.n);
}
function nhSoduInXl(s) {
  if (s.del)
    return !(D ? D.tblNhatKySoDu : []).some(function (r) {
      return num(r['Ngày']) == dn0(s.d);
    });
  return (D ? D.tblNhatKySoDu : []).some(function (r) {
    return num(r['Ngày']) == dn0(s.d) && num(r['Carat thật']) == s.c;
  });
}
function nhForecast(dn) {
  var row = null;
  (M ? M.S : []).forEach(function (r) {
    if (r.d <= dn) row = r;
  });
  return row ? row.bal : null;
}

/* ---------- thông báo nhỏ dưới nút Lưu: giữ qua các lần vẽ lại ngăn kéo ---------- */
var NH_say = {};
function nhSay(id, cls, html) {
  NH_say[id] = { c: cls, h: html, t: Date.now() };
  nhSayApply();
}
function nhSayApply() {
  Object.keys(NH_say).forEach(function (id) {
    var m = NH_say[id],
      el = document.getElementById(id);
    if (Date.now() - m.t > 15000) return delete NH_say[id];
    if (el) {
      el.className = m.c;
      el.innerHTML = m.h;
    }
  });
}

/* ---------- thao tác ---------- */
function nhSetPull(b, p) {
  var w = nhPullOf(b),
    loai = b.t == 'U' ? 'Uma' : 'Support';
  var r = { id: b.id, loai: loai, p: p, n: w ? w.n : nhActual(b), at: new Date().toISOString() };
  if (w && w.pp != null) r.pp = w.pp;
  if (w && w.po != null) r.po = w.po;
  if (p == 'Không') {
    r.n = null;
    delete r.pp;
  }
  NH.pull = NH.pull
    .filter(function (x) {
      return !(x.id == b.id && x.loai == loai);
    })
    .concat([r]);
  nhQueue();
}
function nhSetActual(b, n) {
  var w = nhPullOf(b),
    loai = b.t == 'U' ? 'Uma' : 'Support';
  var r = { id: b.id, loai: loai, p: 'Pull', n: n, at: new Date().toISOString() };
  if (w && w.pp != null) r.pp = w.pp;
  if (w && w.po != null) r.po = w.po;
  NH.pull = NH.pull
    .filter(function (x) {
      return !(x.id == b.id && x.loai == loai);
    })
    .concat([r]);
  nhQueue();
}
/* Lượt quay bằng carat trả phí (daily paid 50 hoặc 150 trả phí): không trừ vào carat miễn phí */
function nhSetPaid(b, pp) {
  var w = nhPullOf(b),
    loai = b.t == 'U' ? 'Uma' : 'Support';
  var r = { id: b.id, loai: loai, p: 'Pull', n: w ? w.n : nhActual(b), at: new Date().toISOString() };
  if (pp != null) r.pp = pp;
  if (w && w.po != null) r.po = w.po;
  NH.pull = NH.pull
    .filter(function (x) {
      return !(x.id == b.id && x.loai == loai);
    })
    .concat([r]);
  nhQueue();
}
/* v4.0: số pity (số bản muốn lấy) cho banner, thay cột Pity Override ở sheet Kế hoạch pull */
function nhSetPity(b, po) {
  var w = nhPullOf(b),
    loai = b.t == 'U' ? 'Uma' : 'Support';
  var r = { id: b.id, loai: loai, p: 'Pull', n: w ? w.n : nhActual(b), at: new Date().toISOString() };
  if (w && w.pp != null) r.pp = w.pp;
  if (po != null) r.po = po;
  NH.pull = NH.pull
    .filter(function (x) {
      return !(x.id == b.id && x.loai == loai);
    })
    .concat([r]);
  nhQueue();
}
/* Kiểm tra gõ nhầm: trả về danh sách cảnh báo (không chặn, bấm Lưu lần nữa để giữ) */
function nhWarn(c, fc, tu, ts, pc) {
  var w = [];
  if (fc != null && fc > 0 && Math.abs(c - fc) > Math.max(5000, 0.2 * fc))
    w.push(
      X('Carats ', 'Carat ') + N(c) + X(' is far from the forecast ', ' lệch xa dự báo ') + N(Math.round(fc)) +
        ' (' + (c > fc ? '+' : '') + Math.round(((c - fc) / fc) * 100) + '%)',
    );
  if (tu > 300 || ts > 300) w.push(X('More than 300 tickets', 'Hơn 300 ticket'));
  if (pc != null && pc > c) w.push(X('Paid carats are more than total carats', 'Carat trả phí lớn hơn tổng carat'));
  return w;
}
function nhSaveSodu() {
  var f = document.getElementById('nhForm');
  var d = f.d.value,
    c = f.c.value === '' ? null : +f.c.value,
    tu = f.tu.value === '' ? null : +f.tu.value,
    ts = f.ts.value === '' ? null : +f.ts.value,
    pc = f.pc.value === '' ? null : +f.pc.value;
  var bad = [];
  if (!/^\d{4}-\d\d-\d\d$/.test(d)) bad.push(X('date', 'ngày'));
  if (c == null || !(c >= 0) || c % 1) bad.push(X('carats', 'carat'));
  if (tu == null || !(tu >= 0) || tu % 1) bad.push(X('Uma tickets', 'ticket Uma'));
  if (ts == null || !(ts >= 0) || ts % 1) bad.push(X('Support tickets', 'ticket Support'));
  if (pc != null && (!(pc >= 0) || pc % 1)) bad.push(X('paid carats', 'carat trả phí'));
  var msg = 'nhMsg';
  if (bad.length) {
    nhSay(msg, 'nhm bad', esc(X('Check: ', 'Kiểm tra lại: ') + bad.join(', ')));
    return false;
  }
  var dn = dn0(d),
    fc = nhForecast(dn);
  var old = NH.sodu.filter(function (r) {
    return r.d == d && !r.del;
  })[0];
  var fc0 = old && old.fc != null ? old.fc : fc == null ? null : Math.round(fc);
  var warn = nhWarn(c, fc0, tu, ts, pc),
    sig = [d, c, tu, ts, pc].join('|');
  if (warn.length && f.dataset.ok != sig) {
    f.dataset.ok = sig;
    nhSay(msg, 'nhm warn', esc(warn.join(' · ')) + '. ' + X('Press <b>Save</b> again to keep it.', 'Bấm <b>Lưu</b> lần nữa nếu đúng.'));
    return false;
  }
  delete f.dataset.ok;
  var r = { d: d, c: c, tu: tu, ts: ts, pc: pc, fc: fc0, at: new Date().toISOString() };
  NH.sodu = NH.sodu
    .filter(function (x) {
      return x.d != d;
    })
    .concat([r]);
  nrSetNote('sodu', d, f.g.value.trim());
  nhSay(msg, 'nhm ok', esc((old ? X('Updated ', 'Đã sửa ') : X('Saved ', 'Đã ghi ')) +
    dmy(dn) +
    (r.fc != null ? X(' · forecast was ', ' · dự báo lúc đó ') + N(r.fc) : '')));
  nhQueue();
  return true;
}
/* Xoá số dư 1 ngày: ghi "bia mộ" {d, del:1} */
function nhDelSodu(d) {
  NH.sodu = NH.sodu
    .filter(function (x) {
      return x.d != d;
    })
    .concat([{ d: d, del: 1, at: new Date().toISOString() }]);
  nrSetNote('sodu', d, '');
  nhQueue();
}

/* ---------- Selector (sheet Selector / tblSelector) ---------- */
function nhSelRows() {
  return (D && D.tblSelector ? D.tblSelector : []).filter(function (r) {
    var e = num(r['Kết thúc']),
      st = num(r['Mở']);
    return r['Mã'] && e != null && e >= TODAY && st != null && st <= TODAY + 90;
  });
}
function nhSelOf(k) {
  return (
    NH.sel.filter(function (r) {
      return r.k == k;
    })[0] || null
  );
}
function nhSelState(r) {
  var w = nhSelOf(r['Mã']);
  return w ? { buy: w.buy || 'Không', card: w.card || '', w: w } : { buy: r['Mua?'] || 'Không', card: r['Thẻ chọn'] || '', w: null };
}
function nhSelInXl(r) {
  var w = nhSelOf(r['Mã']);
  return !w || ((r['Mua?'] || '') == (w.buy || '') && (r['Thẻ chọn'] || '') == (w.card || ''));
}
/* Danh sách thẻ chọn được: ra mắt JP trước Ngày chốt JP. Chưa có lên đầu, rồi LB thấp. */
function nhPool(r) {
  var cut = num(r['Ngày chốt JP']);
  if (cut == null || !D) return [];
  var L;
  if (r['Loại thẻ'] == 'Uma')
    L = D.tblUma
      .filter(function (u) {
        return u['Uma ID'] && num(u['Độ hiếm']) == 3 && num(u['Ra mắt JP']) != null && u['Ra mắt JP'] <= cut;
      })
      .map(function (u) {
        return { n: u['Tên hiển thị'] || u['Nhân vật'], own: u['Đã có'] == 'Có', lb: null };
      });
  else
    L = D.tblSupport
      .filter(function (x) {
        return x['Card ID'] && x['Nguồn'] == 'Gacha' && num(x['Ra mắt JP']) != null && x['Ra mắt JP'] <= cut;
      })
      .map(function (x) {
        return { n: x['Tên hiển thị'] || x['Nhân vật'], own: x['Đã có'] == 'Có', lb: num(x['LB']) };
      });
  return L.sort(function (a, b) {
    var ra = a.own ? 1 + (a.lb == null ? 0 : a.lb) : 0,
      rb = b.own ? 1 + (b.lb == null ? 0 : b.lb) : 0;
    return ra - rb || String(a.n).localeCompare(String(b.n));
  });
}
function nhPoolTag(c, uma) {
  if (!c.own) return X('missing', 'chưa có');
  if (uma) return X('owned', 'đã có');
  return c.lb >= 4 ? 'MLB' : 'LB' + (c.lb || 0);
}
function nhSetSel(k, buy, card) {
  NH.sel = NH.sel
    .filter(function (x) {
      return x.k != k;
    })
    .concat([{ k: k, buy: buy, card: card || '', at: new Date().toISOString() }]);
  nhQueue();
}
function nhSelRow(r) {
  var s = nhSelState(r),
    free = r['Loại'] == 'Free SSR Selector',
    su = r['Loại'] == 'Select Step-Up',
    uma = r['Loại thẻ'] == 'Uma',
    live = num(r['Mở']) <= TODAY,
    pool = nhPool(r);
  var price = free
    ? X('Free', 'Miễn phí')
    : su
      ? N(r['Số bước']) + X(' steps · paid carats', ' bước · carat trả phí')
      : '$' + N(r['Giá (USD)']) + (r['Carat trả phí kèm'] ? ' · +' + N(r['Carat trả phí kèm']) + X(' paid carats', ' carat trả phí') : '');
  var miss = pool.filter(function (c) {
    return !c.own || (!uma && !(c.lb >= 4));
  }).length;
  var opts =
    '<option value="">' + X('Choose a card…', 'Chọn thẻ…') + '</option>' +
    pool
      .map(function (c) {
        return '<option value="' + esc(c.n) + '"' + (c.n == s.card ? ' selected' : '') + '>' + esc(c.n) + ' · ' + nhPoolTag(c, uma) + '</option>';
      })
      .join('');
  return (
    '<div class="nhb nhsel' + (s.buy == 'Có' ? ' on' : '') + '" data-sk="' + esc(r['Mã']) + '"><div class="nhn"><span class="ty ' + (uma ? 'u' : 's') + '">' + (uma ? 'Uma' : 'SC') + '</span><b>' + esc(r['Tên']) + '</b><small>' +
    esc(r['Đợt'] || '') + ' · ' + dm(num(r['Mở'])) + ' → ' + dm(num(r['Kết thúc'])) + (live ? ' · ' + X('open', 'đang mở') : '') + (r['Dự kiến'] == 'Có' ? ' · ' + X('estimated', 'ước tính') : '') +
    '<br>' + price + ' · ' + N(pool.length) + X(' cards, ', ' thẻ, ') + N(miss) + (uma ? X(' missing', ' chưa có') : X(' missing or not MLB', ' chưa có hoặc chưa MLB')) +
    '</small><select data-nh="selc">' + opts + '</select></div><div class="nhc">' +
    (free
      ? ''
      : '<div class="seg"><button data-nh="sbuy" class="' + (s.buy == 'Có' ? 'on' : '') + '">' + (su ? 'Pull' : X('Buy', 'Mua')) + '</button><button data-nh="sskip" class="' + (s.buy == 'Có' ? '' : 'on') + '">' + X('Skip', 'Bỏ qua') + '</button></div>') +
    '</div></div>'
  );
}

/* ---------- giao diện ---------- */
function nhIso(dn) {
  var d = dd(dn);
  return d.toISOString().slice(0, 10);
}
function nhBanners() {
  if (!M) return [];
  return M.B.filter(function (b) {
    return b.e >= TODAY - 14 && b.s <= TODAY + 45;
  });
}
function nhBnName(b) {
  var cs = b.c.filter(function (c) {
    return c.id;
  });
  var mn = cs.filter(function (c) {
    return c.tgt;
  });
  if (!mn.length) mn = cs.slice(0, 2);
  var n = mn
    .map(function (c) {
      return nm(c);
    })
    .filter(Boolean)
    .join(' · ');
  return n || b.name || '#' + b.id;
}
function nhPullRow(b) {
  var p = nhIsPull(b),
    w = nhPullOf(b),
    n = nhActual(b),
    ended = b.e < TODAY,
    live = b.s <= TODAY && !ended;
  return (
    '<div class="nhb' +
    (p ? ' on' : '') +
    '" data-k="' +
    b.k +
    '"><div class="nhn"><span class="ty ' +
    (b.t == 'U' ? 'u' : 's') +
    '">' +
    (b.t == 'U' ? 'Uma' : 'SC') +
    '</span><b>' +
    esc(nhBnName(b)) +
    '</b><small>' +
    dm(b.s) +
    ' → ' +
    dm(b.e) +
    (live ? ' · ' + X('live', 'đang chạy') : ended ? ' · ' + X('ended', 'đã hết') : '') +
    (b.free > 0 ? ' · ' + N(b.free) + X(' free', ' miễn phí') : '') +
    '</small></div><div class="nhc">' +
    (ended
      ? ''
      : '<div class="seg"><button data-nh="pull" class="' +
        (p ? 'on' : '') +
        '">Pull</button><button data-nh="skip" class="' +
        (p ? '' : 'on') +
        '">' +
        X('Skip', 'Bỏ qua') +
        '</button></div>') +
    (p && (live || ended)
      ? '<label class="act" title="' +
        X('Pulls used', 'Số lượt đã dùng') +
        '"><span>' +
        X('Used', 'Đã dùng') +
        '</span><input type="number" min="0" step="1" inputmode="numeric" data-nh="act" value="' +
        (n == null ? '' : n) +
        '" placeholder="' +
        (b.lp != null ? N(b.lp) : N(nhK('LuotPity', 200))) +
        '"></label><label class="act" title="' +
        X('Paid-carat pulls', 'Lượt quay bằng carat trả phí') +
        '"><span>' +
        X('Paid', 'Trả phí') +
        '</span><input type="number" min="0" step="1" inputmode="numeric" data-nh="ppd" value="' +
        (w && w.pp != null ? w.pp : '') +
        '" placeholder="0"></label>'
      : '') +
    (p && !ended
      ? '<label class="act w" title="' +
        X('Pities planned', 'Số pity dự định') +
        '"><span>' +
        X('Pity', 'Pity') +
        '</span>' + OST.stepper('<input type="number" min="0" max="5" step="1" inputmode="numeric" data-nh="pity" value="' +
        (w && w.po != null ? w.po : '') +
        '" placeholder="' +
        nhPityDef(b) +
        '">') + '</label>'
      : '') +
    '</div></div>'
  );
}
function nhPityDef(b) {
  var x = nhXlPull(b);
  if (x && x['Pity Override'] != null && x['Pity Override'] !== '') return x['Pity Override'];
  var v = nhCfgVal(b.t == 'U' ? 'S:UmaPity' : 'S:SupportPity');
  return v == null || v === '' ? (b.t == 'U' ? 1 : 2) : v;
}
function nhXlPull(b) {
  var k = b.id + '-' + (b.t == 'U' ? 'Uma' : 'Support');
  return ((D && D.eng && D.eng.nhPull) || []).filter(function (r) { return String(r['Banner Key']) == k; })[0] || null;
}
function nhSoduList() {
  var xl = M
    ? M.NK.filter(function (r) {
        return num(r['Carat thật']) != null;
      }).map(function (r) {
        return { d: nhIso(r['Ngày']), c: num(r['Carat thật']), pc: num(r['Carat trả phí']), xl: 1 };
      })
    : [];
  var all = {};
  xl.forEach(function (r) {
    all[r.d] = r;
  });
  NH.sodu.forEach(function (r) {
    var inX = nhSoduInXl(r);
    if (r.del) {
      if (inX) delete all[r.d];
      else if (all[r.d]) all[r.d].gone = 1;
    } else all[r.d] = { d: r.d, c: r.c, pc: r.pc, xl: inX ? 1 : 0, w: 1 };
  });
  var L = Object.keys(all)
    .sort()
    .reverse()
    .slice(0, 5)
    .map(function (k) {
      var r = all[k];
      return (
        '<li' + (r.gone ? ' class="gone"' : '') + '><span>' +
        dmy(dn0(r.d)) +
        '</span><b>' +
        N(r.c) +
        '</b>' +
        (r.pc ? '<small class="mut">+' + N(r.pc) + X(' paid', ' trả phí') + '</small>' : '') +
        (r.gone
          ? ''
          : '<button class="del" data-nh="sdel" data-d="' + r.d + '" title="' + X('Delete', 'Xoá') + '" aria-label="Delete">×</button>') +
        '</li>'
      );
    });
  return L.length ? '<ul class="nhl">' + L.join('') + '</ul>' : '';
}
function nhRender() {
  var el = document.getElementById('nh');
  if (!el || el.hidden) return;
  var today = nhIso(TODAY),
    old =
      NH.sodu.filter(function (r) {
        return r.d == today && !r.del;
      })[0] || {};
  var fc = nhForecast(TODAY);
  var bs = nhBanners();
  var pv = nhPvpRows();
  el.innerHTML =
    '<div class="nhh"><b>' +
    X('Log', 'Nhập nhanh') +
    '</b><span id="nhSync">' +
    nhStatusTxt() +
    '</span><button class="x" data-nh="close" aria-label="Close">×</button></div>' +
    nhTabs(bs.length + nhSelRows().length, pv.length) +
    '<section data-t="bal"><h3>' +
    X('Balance today', 'Số dư hôm nay') +
    '<small>' +
    (fc != null ? X('Forecast ', 'Dự báo ') + N(fc) : '') +
    '</small></h3>' +
    '<form id="nhForm" autocomplete="off" novalidate><div class="nhg">' +
    '<label class="nhwide"><span>' + X('Free carats', 'Carat miễn phí') + '</span>' + OST.fx('<input name="c" type="number" min="0" step="1" inputmode="numeric" placeholder="' + (fc != null ? Math.round(fc) : '') + '" value="' + (old.c != null ? old.c : '') + '">', X('carats', 'carat')) +
    '<small class="ohint" id="nhHint">' + nhHint(old.c, today) + '</small></label>' +
    '<label><span>' + X('Uma tickets', 'Ticket Uma') + '</span>' + OST.stepper('<input name="tu" type="number" min="0" step="1" inputmode="numeric" value="' + (old.tu != null ? old.tu : '') + '">') + '</label>' +
    '<label><span>' + X('Support tickets', 'Ticket Support') + '</span>' + OST.stepper('<input name="ts" type="number" min="0" step="1" inputmode="numeric" value="' + (old.ts != null ? old.ts : '') + '">') + '</label>' +
    '<label><span>' + X('Paid carats', 'Carat trả phí') + ' <i class="opt">' + X('optional', 'không bắt buộc') + '</i></span>' + OST.fx('<input name="pc" type="number" min="0" step="1" inputmode="numeric" value="' + (old.pc != null ? old.pc : nhPaid() || '') + '">', X('paid', 'trả phí')) + '</label>' +
    '<label><span>' + X('Date', 'Ngày') + '</span><input name="d" type="date" value="' + today + '" max="' + today + '"></label>' +
    '<label class="nhwide"><span>' + X('Private note', 'Ghi chú riêng') + ' <i class="opt">' + X('private', 'riêng tư') + '</i></span><input name="g" type="text" maxlength="300" placeholder="' + X('e.g. bought the monthly pass', 'vd. mua gói tháng') + '" value="' + esc(nrNote('sodu', today)) + '"></label>' +
    '</div><div class="nhact"><button class="btn p" type="submit">' + (old.c != null ? X('Update', 'Cập nhật') : X('Save', 'Lưu')) + '</button><span id="nhMsg" class="nhm"></span></div></form>' +
    nhSoduList() +
    '</section><section data-t="ban"><h3>' +
    X('Pulls', 'Pull') +
    '</h3>' +
    (bs.length ? bs.map(nhPullRow).join('') : '<p class="mut">' + X('No banners in this window.', 'Không có banner nào.') + '</p>') +
    '</section>' +
    (nhSelRows().length
      ? '<section data-t="ban"><h3>' + X('Selectors', 'Selector') + '</h3>' + nhSelRows().map(nhSelRow).join('') + '</section>'
      : '') +
    (pv.length
      ? '<section data-t="cm"><h3>' + X('CM and LoH results', 'Kết quả CM và LoH') + '</h3>' + pv.map(nhPvpRow).join('') + '</section>'
      : '<section data-t="cm"><h3>' + X('CM and LoH results', 'Kết quả CM và LoH') + '</h3><p class="mut">' + X('No CM or LoH right now.', 'Hiện không có CM hay LoH.') + '</p></section>') +
    nhMocSection() +
    nhSetSection() +
    '<datalist id="nhUmaMe">' + nhUmaNames(true).map(function (x) {
      return '<option value="' + esc(x) + '">';
    }).join('') + '</datalist><datalist id="nhUmaAll">' + nhUmaNames(false).map(function (x) {
      return '<option value="' + esc(x) + '">';
    }).join('') + '</datalist>' +
    '';
  el.dataset.tab = NH_TAB;
  if (typeof OST != 'undefined') OST.stick(el);
  nhSayApply();
}
/* Gợi ý dưới ô Carat: so với dự báo của ngày đang chọn */
function nhHint(c, iso) {
  var fc = nhForecast(dn0(iso || nhIso(TODAY)));
  if (fc == null) return '';
  if (c == null || c === '' || !isFinite(+c)) return '';
  var d = +c - fc, pc = fc > 0 ? Math.round((d / fc) * 1000) / 10 : 0;
  if (!Math.round(d)) return X('Exactly as forecast', 'Đúng dự báo');
  return (d > 0 ? '+' : '−') + N(Math.abs(d)) + ' (' + (d > 0 ? '+' : '−') + Math.abs(pc) + '%)' + X(' vs forecast', ' so với dự báo');
}
function nhHintUpd(f) {
  var h = document.getElementById('nhHint');
  if (!h || !f) return;
  var c = f.c.value.trim(), fc = nhForecast(dn0(f.d.value || nhIso(TODAY)));
  h.innerHTML = nhHint(c === '' ? null : +c, f.d.value);
  var far = c !== '' && fc != null && fc > 0 && Math.abs(+c - fc) > Math.max(5000, 0.2 * fc);
  h.className = 'ohint' + (c === '' ? '' : far ? ' w' : ' ok');
  f.c.placeholder = fc != null ? Math.round(fc) : '';
}
/* Thanh tab của khung Log: Số dư / Banner / CM / Cột mốc (chỉ ẩn hiện, không vẽ lại) */
var NH_TAB = 'bal';
try {
  NH_TAB = sessionStorage.getItem('oishi-nhtab') || 'bal';
} catch (e) {}
function nhTabs(nBan, nCm) {
  var T = [
    ['bal', X('Balance', 'Số dư'), ''],
    ['ban', X('Banners', 'Banner'), nBan],
    ['cm', X('CM & LoH', 'CM & LoH'), nCm],
    ['moc', X('Milestones', 'Cột mốc'), ''],
    ['set', X('Settings', 'Cài đặt'), ''],
  ];
  return (
    '<div class="nhtabs" role="tablist">' +
    T.map(function (t) {
      return (
        '<button type="button" role="tab" data-nh="tab" data-t="' + t[0] + '" aria-selected="' + (NH_TAB == t[0]) + '">' +
        t[1] + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</button>'
      );
    }).join('') +
    '</div>'
  );
}
function nhSetTab(t) {
  NH_TAB = t;
  try {
    sessionStorage.setItem('oishi-nhtab', t);
  } catch (e) {}
  var el = document.getElementById('nh');
  if (!el) return;
  el.dataset.tab = t;
  [].forEach.call(el.querySelectorAll('.nhtabs button'), function (b) {
    b.setAttribute('aria-selected', b.dataset.t == t);
  });
  if (t == 'set') nhRender();
  el.scrollTop = 0;
}
function nhRefresh() {
  if (D && typeof renderAll == 'function') {
    /* dựng lại mô hình để số dư tính luôn thay đổi Pull */
    var y = window.scrollY;
    M = nhBuild();
    renderAll();
    window.scrollTo(0, y);
  } else nhRender();
}
function nhOpen(show) {
  var el = document.getElementById('nh');
  if (!el) {
    el = document.createElement('aside');
    el.id = 'nh';
    el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', nhClick);
    el.addEventListener('change', nhChange);
    el.addEventListener('input', function (e) {
      if (e.target.classList.contains('bad')) {
        e.target.classList.remove('bad');
        e.target.removeAttribute('aria-invalid');
      }
      var f = e.target.form;
      if (f && f.id == 'nhForm' && (e.target.name == 'c' || e.target.name == 'd')) nhHintUpd(f);
    });
    el.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.id == 'nhForm') {
        if (nhSaveSodu()) nhRender();
      } else if (f.id == 'nhMoc') nhSaveMoc(f);
      else if (f.dataset.pk) nhSavePvp(f);
    });
  }
  el.hidden = show === false ? true : show === true ? false : !el.hidden;
  document.body.classList.toggle('nhopen', !el.hidden);
  if (!el.hidden) {
    nhRender();
    var c = el.querySelector('input[name=c]');
    if (c && !c.value && NH_TAB == 'bal') c.focus();
  }
}
function nhBanner(el) {
  var k = el.closest('[data-k]');
  if (!k || !M) return null;
  return (
    M.B.filter(function (b) {
      return b.k == k.dataset.k;
    })[0] || null
  );
}
function nhClick(e) {
  if (typeof OST != 'undefined' && e.target.closest('.oset') && OST.handle(e, nhStApi())) return;
  var a = e.target.closest('[data-nh]');
  if (!a) return;
  var act = a.dataset.nh;
  if (act == 'close') return nhOpen(false);
  if (act == 'tab') return nhSetTab(a.dataset.t);
  if (act == 'tok') {
    e.preventDefault();
    return ghSetup(function () {
      nhPush();
    });
  }
  if (act == 'retry') {
    e.preventDefault();
    return nhPush();
  }
  if (act == 'rdir') {
    e.preventDefault();
    return nrDir(2)
      .then(function () {
        return nrSave(1);
      })
      .catch(function (er) {
        NR_st = 'err';
        NR_err = er.message;
      })
      .then(function () {
        nrLoad();
      });
  }
  if (act == 'sdel') {
    /* bấm 2 lần mới xoá */
    if (a.dataset.arm != '1') {
      a.dataset.arm = '1';
      a.textContent = X('Delete?', 'Xoá?');
      a.classList.add('arm');
      return;
    }
    nhDelSodu(a.dataset.d);
    return nhRender();
  }
  if (act == 'pclr') {
    var pf = a.closest('[data-pk]');
    if (a.dataset.arm != '1') {
      a.dataset.arm = '1';
      a.textContent = X('Clear this result?', 'Xoá kết quả này?');
      return;
    }
    return nhClearPvp(pf.dataset.pk);
  }
  if (act == 'medit') {
    NH_mocEdit = a.dataset.id;
    nhRender();
    var mf = document.getElementById('nhMoc');
    if (mf) mf.scrollIntoView({ block: 'center' });
    return;
  }
  if (act == 'mcancel') {
    NH_mocEdit = null;
    return nhRender();
  }
  if (act == 'mdel') {
    if (a.dataset.arm != '1') {
      a.dataset.arm = '1';
      a.textContent = X('Delete?', 'Xoá?');
      a.classList.add('arm');
      return;
    }
    return nhDelMoc(a.dataset.id);
  }
  if (act == 'sbuy' || act == 'sskip') {
    var sk = a.closest('[data-sk]').dataset.sk,
      sr = nhSelRows().filter(function (r) {
        return r['Mã'] == sk;
      })[0];
    if (!sr) return;
    nhSetSel(sk, act == 'sbuy' ? 'Có' : 'Không', nhSelState(sr).card);
    return nhRender();
  }
  var b = nhBanner(a);
  if (!b) return;
  if (act == 'pull' || act == 'skip') {
    nhSetPull(b, act == 'pull' ? 'Pull' : 'Không');
    nhRender();
  }
}
function nhChange(e) {
  if (typeof OST != 'undefined' && e.target.closest('.oset') && OST.handle(e, nhStApi())) return;
  var sc = e.target.closest('[data-nh=selc]');
  if (sc) {
    var sk = sc.closest('[data-sk]').dataset.sk,
      sr = nhSelRows().filter(function (r) {
        return r['Mã'] == sk;
      })[0];
    if (!sr) return;
    var st = nhSelState(sr);
    /* chọn thẻ cho selector trả phí = mua luôn */
    nhSetSel(sk, sc.value ? 'Có' : st.buy, sc.value);
    return nhRender();
  }
  var a = e.target.closest('[data-nh=act],[data-nh=ppd],[data-nh=pity]');
  if (!a) return;
  var b = nhBanner(a);
  if (!b) return;
  var v = a.value.trim();
  if (v !== '' && !(+v >= 0 && +v % 1 === 0)) {
    a.classList.add('bad');
    return;
  }
  if (a.dataset.nh == 'pity') nhSetPity(b, v === '' ? null : +v);
  else if (a.dataset.nh == 'ppd') nhSetPaid(b, v === '' ? null : +v);
  else nhSetActual(b, v === '' ? null : +v);
  nhRender();
}
/* Nút Pull nhỏ trên thẻ banner (trang Banners) */
function nhCardBtn(b) {
  if (b.e < TODAY) return '';
  var p = nhIsPull(b),
    w = nhPullOf(b);
  return (
    '<button class="nhpb' +
    (p ? ' on' : '') +
    '" data-nhk="' +
    b.k +
    '" title="' +
    X('Pull / Skip', 'Pull / Bỏ qua') +
    '">' +
    (p ? 'PULL' : X('Skip', 'Bỏ qua')) +
    '</button>'
  );
}
document.addEventListener('click', function (e) {
  var a = e.target.closest('[data-nhk]');
  if (!a || !M) return;
  e.stopPropagation();
  var b = M.B.filter(function (x) {
    return x.k == a.dataset.nhk;
  })[0];
  if (!b) return;
  nhSetPull(b, nhIsPull(b) ? 'Không' : 'Pull');
  nhRender();
}, true);
document.addEventListener('keydown', function (e) {
  if (e.key == 'Escape') nhOpen(false);
});

/* Carat trả phí mới nhất (nhap.json hoặc cột Carat trả phí ở Nhật ký số dư) */
function nhPaid() {
  var best = null;
  (D ? D.tblNhatKySoDu : []).forEach(function (r) {
    var v = num(r['Carat trả phí']), d = num(r['Ngày']);
    if (v != null && d != null && (!best || d >= best[0])) best = [d, v];
  });
  NH.sodu.forEach(function (r) {
    var d = dn0(r.d);
    if (r.pc != null && (!best || d >= best[0])) best = [d, r.pc];
  });
  return best ? best[1] : null;
}
/* Dữ liệu cho ô nhập trên trang điện thoại (summary.json → log) */
function nhPhoneLog() {
  var bal = [];
  for (var k = -14; k <= 21; k++) {
    var v = nhForecast(TODAY + k);
    if (v != null) bal.push([nhIso(TODAY + k), Math.round(v)]);
  }
  return {
    bal: bal,
    paid: nhPaid(),
    /* CM/LoH: không gửi ghi chú (trang điện thoại công khai) */
    ranks: (D && D.rankList) || { CM: [], LoH: [] },
    umaMe: nhUmaNames(true),
    umaAll: nhUmaNames(false),
    umaIds: (M ? M.U : []).reduce(function (o, u) {
      o[u.n] = u.id;
      return o;
    }, {}),
    pvp: nhPvpRows().map(function (r) {
      var k = nhPvpKey(r);
      return {
        k: k,
        loai: r['Loại'],
        title: nhPvpTitle(r),
        e: nhIso(num(r['Kết thúc (Global)'])),
        rank: r['Hạng đạt'] || '',
        me: r['Uma của tôi'] || '',
        opp: r['Uma đối thủ'] || '',
        w: num(r['Thắng']),
        n: num(r['Số trận']),
        team: r['Loại'] == 'CM' ? nhTeamXl(k) : null,
      };
    }),
    sel: nhSelRows().map(function (r) {
      var s = nhSelState(r);
      return {
        k: r['Mã'],
        name: r['Tên'],
        dot: r['Đợt'] || '',
        loai: r['Loại'],
        the: r['Loại thẻ'],
        s: nhIso(num(r['Mở'])),
        e: nhIso(num(r['Kết thúc'])),
        usd: num(r['Giá (USD)']),
        pc: num(r['Carat trả phí kèm']),
        steps: num(r['Số bước']),
        est: r['Dự kiến'] == 'Có',
        buy: r['Mua?'] || 'Không',
        card: r['Thẻ chọn'] || '',
        pool: nhPool(r).map(function (c) {
          return [c.n, nhPoolTag(c, r['Loại thẻ'] == 'Uma')];
        }),
      };
    }),
    banners: nhBanners().map(function (b) {
      return {
        id: b.id,
        loai: b.t == 'U' ? 'Uma' : 'Support',
        name: nhBnName(b),
        start: nhIso(b.s),
        end: nhIso(b.e),
        pull: b.pull ? 'Pull' : 'Không',
        n: num(nhXlRow(b)['Lượt thực tế']),
        lp: b.lp,
        free: b.free,
        /* pity mặc định riêng của banner trong Excel (cột Pity Override); trống = theo Settings */
        pox: (function () {
          var x = nhXlPull(b);
          return x && x['Pity Override'] != null && x['Pity Override'] !== '' ? x['Pity Override'] : null;
        })(),
      };
    }),
  };
}

/* ======================================================================
   Phần riêng tư: ghi chú tự do + cột mốc. KHÔNG lên GitHub.
   Lưu ở file Documents\Oishi\nhap_rieng.json (dashboard ghi qua quyền thư mục của Chrome),
   Excel đọc bằng query qNhapRieng. Bản nháp trên máy: localStorage 'oishi-rieng'.
   ====================================================================== */
var NR_KEY = 'oishi-rieng',
  NR_FILE = 'nhap_rieng.json';
var NR = { v: 1, notes: { sodu: {}, pvp: {} }, moc: [], dirty: false },
  NR_dir = null,
  NR_st = 'local'; // local | ok | err
function nrNorm(o) {
  var n = (o && o.notes) || {};
  return { v: 1, notes: { sodu: n.sodu || {}, pvp: n.pvp || {} }, moc: (o && o.moc) || [], dirty: !!(o && o.dirty) };
}
function nrLocal() {
  try {
    var o = JSON.parse(localStorage.getItem(NR_KEY) || 'null');
    if (o && o.v) NR = nrNorm(o);
  } catch (e) {}
}
function nrKeep() {
  try {
    localStorage.setItem(NR_KEY, JSON.stringify(NR));
  } catch (e) {}
}
function nrNote(kind, k) {
  return NR.notes[kind][k] || '';
}
function nrSetNote(kind, k, t) {
  if ((NR.notes[kind][k] || '') == t) return;
  if (t) NR.notes[kind][k] = t;
  else delete NR.notes[kind][k];
  NR.dirty = true;
  nrKeep();
  nrSave(1);
}
/* ask: 0 = không hỏi gì, 1 = được xin lại quyền (cần đang bấm chuột), 2 = được mở hộp chọn thư mục */
async function nrDir(ask) {
  if (!NR_dir) NR_dir = (await idb.get('rootDir').catch(function () {})) || null;
  if (!NR_dir) {
    if (ask < 2 || !window.showDirectoryPicker) return null;
    var d = await showDirectoryPicker({ id: 'oishi-root', mode: 'readwrite' });
    try {
      await d.getDirectoryHandle('du_lieu');
    } catch (e) {
      throw new Error(X('Pick the Documents\\Oishi folder (the one with du_lieu).', 'Hãy chọn thư mục Documents\\Oishi (có thư mục du_lieu).'));
    }
    NR_dir = d;
    idb.set('rootDir', d).catch(function () {});
  }
  var q = await NR_dir.queryPermission({ mode: 'readwrite' });
  if (q == 'granted') return NR_dir;
  if (!ask) return null;
  q = await NR_dir.requestPermission({ mode: 'readwrite' });
  return q == 'granted' ? NR_dir : null;
}
/* Mở trang: file trên máy là bản gốc, trừ khi còn thay đổi chưa ghi */
async function nrLoad() {
  try {
    var d = await nrDir(0);
    if (!d) return;
    if (NR.dirty) return nrSave(0);
    var fh = await d.getFileHandle(NR_FILE).catch(function () {
      return null;
    });
    if (fh) {
      NR = nrNorm(JSON.parse((await (await fh.getFile()).text()) || '{}'));
      nrKeep();
    }
    NR_st = 'ok';
  } catch (e) {
    NR_st = 'err';
  }
  nhRender();
}
async function nrSave(ask) {
  try {
    var d = await nrDir(ask);
    if (!d) {
      NR_st = 'local';
      return false;
    }
    var fh = await d.getFileHandle(NR_FILE, { create: true });
    var w = await fh.createWritable();
    var txt = JSON.stringify({ v: 1, notes: NR.notes, moc: NR.moc }, null, 1);
    await w.write(txt);
    await w.close();
    await nrBackup(d, txt);
    NR.dirty = false;
    nrKeep();
    NR_st = 'ok';
    return true;
  } catch (e) {
    NR_st = 'err';
    NR_err = e.message;
    return false;
  } finally {
    var t = document.getElementById('nrSt');
    if (t) t.innerHTML = nrStTxt();
  }
}
var NR_err = '';
/* Bản sao mỗi ngày: Oishi_sao_luu\nhap_rieng_YYYY-MM-DD.json (ghi đè trong cùng ngày). Lỗi sao lưu không chặn việc lưu chính. */
async function nrBackup(d, txt) {
  try {
    var bk = await d.getDirectoryHandle('Oishi_sao_luu', { create: true });
    var fh = await bk.getFileHandle('nhap_rieng_' + isoT(Date.now()).slice(0, 10) + '.json', { create: true });
    var w = await fh.createWritable();
    await w.write(txt);
    await w.close();
  } catch (e) {
    console.warn('nhap_rieng backup', e);
  }
}
function nrStTxt() {
  if (NR_st == 'ok') return '<span class="nhs ok">' + X('Saved in nhap_rieng.json on this PC', 'Đã lưu vào nhap_rieng.json trên máy') + '</span>';
  return (
    '<span class="nhs bad">' +
    (NR_st == 'err' ? X('Could not write the file (', 'Không ghi được file (') + esc(NR_err) + '). ' : X('Kept in this browser only. ', 'Mới lưu trong trình duyệt. ')) +
    '<a href="#" data-nh="rdir">' + X('Connect the Oishi folder', 'Kết nối thư mục Oishi') + '</a></span>'
  );
}

/* ======================================================================
   Kết quả CM / LoH + đội hình (Nhật ký PvP, Đội Hình)
   ====================================================================== */
var NH_STY = ['Front', 'Pace', 'Late', 'End'];
function nhPvpKey(r) {
  return r['Loại'] + '-' + r['Kỳ'];
}
function nhPvpRows() {
  if (!D) return [];
  return D.tblNhatKy
    .filter(function (r) {
      var e = num(r['Kết thúc (Global)']);
      return r['Loại'] && r['Kỳ'] != null && e != null && e >= TODAY - 45 && e <= TODAY + 30;
    })
    .slice(-4)
    .reverse();
}
function nhPvpOf(k) {
  return (
    NH.pvp.filter(function (x) {
      return x.k == k;
    })[0] || null
  );
}
function nhTeamXl(k) {
  return ((D && D.tblDoiHinh) || [])
    .filter(function (x) {
      return x['Mã'] == k && x['Uma '];
    })
    .sort(function (a, b) {
      return num(a['Vị trí']) - num(b['Vị trí']);
    })
    .map(function (x) {
      return [x['Uma '], x['Style'] || ''];
    });
}
function nhTeamOf(k) {
  var w = NH.team.filter(function (x) {
    return x.k == k;
  })[0];
  return w ? { slots: w.slots || [], w: w } : { slots: nhTeamXl(k), w: null };
}
function nhPvpState(r) {
  var k = nhPvpKey(r),
    w = nhPvpOf(k);
  var e = w
    ? { rank: w.rank || '', me: w.me || '', opp: w.opp || '', w: w.w, n: w.n }
    : { rank: r['Hạng đạt'] || '', me: r['Uma của tôi'] || '', opp: r['Uma đối thủ'] || '', w: num(r['Thắng']), n: num(r['Số trận']) };
  e.k = k;
  e.web = w;
  return e;
}
function nhPvpInXl(r) {
  var k = nhPvpKey(r),
    w = nhPvpOf(k),
    t = NH.team.filter(function (x) {
      return x.k == k;
    })[0];
  var ok = true;
  if (w)
    ok =
      (r['Hạng đạt'] || '') == (w.rank || '') &&
      (r['Uma của tôi'] || '') == (w.me || '') &&
      (r['Uma đối thủ'] || '') == (w.opp || '') &&
      num(r['Thắng']) == (w.w == null ? null : w.w) &&
      num(r['Số trận']) == (w.n == null ? null : w.n);
  if (ok && t) ok = JSON.stringify(nhTeamXl(k)) == JSON.stringify(t.slots || []);
  return ok;
}
function nhUmaNames(ownOnly) {
  return (M ? M.U : [])
    .filter(function (u) {
      return !ownOnly || u.own;
    })
    .map(function (u) {
      return u.n;
    })
    .sort();
}
function nhPvpTitle(r) {
  var n = String(r['Tên'] || '');
  return r['Loại'] == 'CM' ? 'CM ' + r['Kỳ'] + ' · ' + n.replace(/^Champions Meeting \d+ /, '') : 'LoH ' + r['Kỳ'];
}
function nhPvpRow(r) {
  var s = nhPvpState(r),
    cm = r['Loại'] == 'CM',
    e = num(r['Kết thúc (Global)']),
    list = ((D.rankList || {})[r['Loại']] || []).slice(),
    team = cm ? nhTeamOf(s.k).slots : [];
  if (s.rank && list.indexOf(s.rank) < 0) list.push(s.rank);
  var sel =
    '<select name="rank"><option value="">' + X('Rank…', 'Hạng…') + '</option>' +
    list.map(function (x) {
      return '<option' + (x == s.rank ? ' selected' : '') + '>' + esc(x) + '</option>';
    }).join('') +
    '</select>';
  var slot = function (i) {
    var t = team[i] || ['', ''];
    return (
      '<div class="nhslot"><span>' + (i + 1) + '</span><input name="u' + i + '" list="nhUmaMe" value="' + esc(t[0]) + '" placeholder="' + X('Uma', 'Uma') + '">' +
      '<select name="s' + i + '"><option value="">' + X('Style', 'Chiến thuật') + '</option>' +
      NH_STY.map(function (x) {
        return '<option' + (x == t[1] ? ' selected' : '') + '>' + x + '</option>';
      }).join('') +
      '</select></div>'
    );
  };
  return (
    '<form class="nhb nhpvp" data-pk="' + esc(s.k) + '" autocomplete="off"><div class="nhn"><span class="ty ' + (cm ? 'u' : 's') + '">' + (cm ? 'CM' : 'LoH') + '</span><b>' +
    esc(nhPvpTitle(r)) + '</b><small>' + (e < TODAY ? X('ended ', 'kết thúc ') : X('ends ', 'kết thúc ')) + dm(e) +
    '</small></div>' +
    '<div class="nhg">' +
    '<label><span>' + X('Final rank', 'Hạng đạt') + '</span>' + sel + '</label>' +
    '<label><span>' + X('Wins / races', 'Thắng / số trận') + '</span><span class="nhwn"><input name="w" type="number" min="0" step="1" inputmode="numeric" value="' + (s.w == null ? '' : s.w) + '"><i>/</i><input name="n" type="number" min="0" step="1" inputmode="numeric" value="' + (s.n == null ? '' : s.n) + '"></span></label>' +
    '<label><span>' + X('My top Uma in finals', 'Uma của tôi (về cao nhất)') + '</span><input name="me" list="nhUmaMe" value="' + esc(s.me) + '"></label>' +
    '<label><span>' + X('Top opponent Uma', 'Uma đối thủ (về cao nhất)') + '</span><input name="opp" list="nhUmaAll" value="' + esc(s.opp) + '"></label>' +
    '</div>' +
    (cm ? '<div class="nhteam"><span>' + X('Team', 'Đội hình') + '</span>' + slot(0) + slot(1) + slot(2) + '</div>' : '') +
    '<input class="nhnote" name="g" type="text" placeholder="' + X('Private note (stays on this PC)', 'Ghi chú riêng (chỉ lưu trên máy)') + '" value="' + esc(nrNote('pvp', s.k) || r['Ghi chú'] || '') + '">' +
    '<div class="nhact"><button class="btn p" type="submit">' + X('Save', 'Lưu') + '</button><button class="btn" type="button" data-nh="pclr">' + X('Clear', 'Xoá') + '</button><span class="nhm" id="pm-' + esc(s.k) + '"></span></div>' +
    '</form>'
  );
}
function nhSavePvp(f) {
  var k = f.dataset.pk,
    cm = /^CM-/.test(k),
    msg = 'pm-' + k;
  var v = function (n) {
    return f[n].value.trim();
  };
  var w = v('w') === '' ? null : +v('w'),
    n = v('n') === '' ? null : +v('n');
  var bad = [];
  if (w != null && !(w >= 0 && w % 1 === 0)) bad.push(X('wins', 'số thắng'));
  if (n != null && !(n >= 0 && n % 1 === 0)) bad.push(X('races', 'số trận'));
  if (w != null && n != null && w > n) bad.push(X('wins are more than races', 'thắng nhiều hơn số trận'));
  var slots = [];
  if (cm)
    for (var i = 0; i < 3; i++) {
      var u = v('u' + i),
        st = f['s' + i].value;
      if (u) slots.push([u, st]);
      else if (st) bad.push(X('slot ', 'ô ') + (i + 1) + X(' has a style but no Uma', ' có chiến thuật mà chưa có Uma'));
    }
  if (bad.length) {
    nhSay(msg, 'nhm bad', esc(X('Check: ', 'Kiểm tra lại: ') + bad.join(', ')));
    return;
  }
  /* tên Uma lạ = có thể gõ nhầm: cảnh báo, bấm Lưu lần nữa để giữ */
  var known = {};
  nhUmaNames(false).forEach(function (x) {
    known[x] = 1;
  });
  var odd = [v('me'), v('opp')]
    .concat(
      slots.map(function (x) {
        return x[0];
      }),
    )
    .filter(function (x) {
      return x && !known[x];
    });
  var sig = JSON.stringify([v('rank'), w, n, v('me'), v('opp'), slots]);
  if (odd.length && f.dataset.ok != sig) {
    f.dataset.ok = sig;
    nhSay(msg, 'nhm warn', X('Not in the Uma list: ', 'Không có trong danh sách Uma: ') + esc(odd.join(', ')) + '. ' + X('Press <b>Save</b> again to keep it.', 'Bấm <b>Lưu</b> lần nữa nếu đúng.'));
    return;
  }
  var at = new Date().toISOString();
  NH.pvp = NH.pvp
    .filter(function (x) {
      return x.k != k;
    })
    .concat([{ k: k, rank: f.rank.value, me: v('me'), opp: v('opp'), w: w, n: n, at: at }]);
  if (cm && JSON.stringify(slots) != JSON.stringify(nhTeamOf(k).slots))
    NH.team = NH.team
      .filter(function (x) {
        return x.k != k;
      })
      .concat([{ k: k, slots: slots, at: at }]);
  nrSetNote('pvp', k, v('g'));
  nhSay(msg, 'nhm ok', X('Saved', 'Đã lưu'));
  nhQueue();
}
function nhClearPvp(k) {
  var at = new Date().toISOString();
  NH.pvp = NH.pvp
    .filter(function (x) {
      return x.k != k;
    })
    .concat([{ k: k, rank: '', me: '', opp: '', w: null, n: null, at: at }]);
  if (/^CM-/.test(k))
    NH.team = NH.team
      .filter(function (x) {
        return x.k != k;
      })
      .concat([{ k: k, slots: [], at: at }]);
  nrSetNote('pvp', k, '');
  nhQueue();
}

/* ======================================================================
   Cột mốc (chỉ trên PC, file riêng). Dòng gõ tay trong Excel (không có Mã mốc) chỉ hiển thị.
   ====================================================================== */
var NH_MOC = ['Khởi đầu', 'Uma', 'Support', 'CM', 'LoH', 'Oishi', 'Đời thực', 'Khác'],
  NH_MOC_EN = ['Start', 'Uma', 'Support', 'CM', 'LoH', 'Oishi', 'Real life', 'Other'],
  NH_mocEdit = null;
function nhMocInXl(m) {
  var rows = (D && D.tblCotMoc) || [];
  var x = rows.filter(function (r) {
    return r['Mã mốc'] == m.id;
  })[0];
  if (m.del) return !x;
  return !!x && x['Tiêu đề'] == m.title && nhIso(num(x['Ngày'])) == m.d;
}
function nhMocList() {
  var web = NR.moc.filter(function (m) {
    return !m.del;
  });
  var ids = {};
  NR.moc.forEach(function (m) {
    ids[m.id] = 1;
  });
  var xl = ((D && D.tblCotMoc) || [])
    .filter(function (r) {
      return r['Tiêu đề'] && !ids[r['Mã mốc']];
    })
    .map(function (r) {
      return { d: num(r['Ngày']) != null ? nhIso(num(r['Ngày'])) : '', loai: r['Loại'], title: r['Tiêu đề'], xl: 1 };
    });
  return web
    .concat(xl)
    .sort(function (a, b) {
      return a.d < b.d ? 1 : -1;
    })
    .slice(0, 8);
}
function nhMocSection() {
  var e = NH_mocEdit
    ? NR.moc.filter(function (m) {
        return m.id == NH_mocEdit;
      })[0] || {}
    : {};
  var L = nhMocList()
    .map(function (m) {
      return (
        '<li><span>' + (m.d ? dmy(dn0(m.d)) : '—') + '</span><b>' + esc(m.title) + '</b><small class="mut">' + esc(nhMocType(m.loai)) + '</small>' +
        (m.xl
          ? ''
          : '<button class="ed" data-nh="medit" data-id="' + esc(m.id) + '">' + X('Edit', 'Sửa') + '</button>' +
            '<button class="del" data-nh="mdel" data-id="' + esc(m.id) + '" aria-label="Delete">×</button>') +
        '</li>'
      );
    })
    .join('');
  return (
    '<section data-t="moc"><h3>' + X('Milestones', 'Cột mốc') + '</h3>' +
    '<form id="nhMoc" autocomplete="off"><div class="nhg">' +
    '<label><span>' + X('Date', 'Ngày') + '</span><input name="d" type="date" value="' + esc(e.d || nhIso(TODAY)) + '"></label>' +
    '<label><span>' + X('Type', 'Loại') + '</span><select name="loai">' +
    NH_MOC.map(function (x, i) {
      return '<option value="' + esc(x) + '"' + (x == (e.loai || 'Khác') ? ' selected' : '') + '>' + esc(LANG == 'en' ? NH_MOC_EN[i] : x) + '</option>';
    }).join('') +
    '</select></label></div>' +
    '<input name="title" type="text" maxlength="120" placeholder="' + X('Title, e.g. First Agnes Digital', 'Tiêu đề, vd. Có Agnes Digital lần đầu') + '" value="' + esc(e.title || '') + '">' +
    '<textarea name="story" rows="3" maxlength="2000" placeholder="' + X('Story (optional)', 'Câu chuyện (không bắt buộc)') + '">' + esc(e.story || '') + '</textarea>' +
    '<div class="nhg"><label><span>' + X('Card / Uma ID', 'ID thẻ / Uma') + ' <i class="opt">' + X('optional', 'không bắt buộc') + '</i></span><input name="img" type="number" min="0" step="1" inputmode="numeric" value="' + (e.img != null ? e.img : '') + '"></label>' +
    '<label class="nhck"><input name="star" type="checkbox"' + (e.star ? ' checked' : '') + '><span>' + X('Highlight', 'Nổi bật') + '</span></label></div>' +
    '<div class="nhact"><button class="btn p" type="submit">' + (NH_mocEdit ? X('Save changes', 'Lưu thay đổi') : X('Add milestone', 'Thêm cột mốc')) + '</button>' +
    (NH_mocEdit ? '<button class="btn" type="button" data-nh="mcancel">' + X('Cancel', 'Huỷ') + '</button>' : '') +
    '<span id="nhMocMsg" class="nhm"></span></div></form>' +
    (L ? '<ul class="nhl">' + L + '</ul>' : '') +
    '<p class="nhpriv" id="nrSt">' + nrStTxt() + '</p></section>'
  );
}
/* ===== v4.0: tab Settings — Cài đặt + Hằng số sửa ngay trên web (thay hai sheet Cài đặt, Hằng số) =====
   Lưu vào nhap.json danh sách cfg: { k: "S:CMRank" | "C:DailyLogin", v, at } (chỉ số và lựa chọn, không chữ tự do).
   Log thắng giá trị trong Excel / bản nền; "Dùng giá trị Excel" = xoá (del: 1). Ngày lưu dạng số seri như Excel. */
var NH_DATEK = ['CycleStart', 'TrainingPassStart'];
function nhCfgOf(k) {
  return (NH.cfg || []).filter(function (x) { return x.k == k; })[0] || null;
}
function nhCfgVal(k) {
  var w = nhCfgOf(k);
  if (w && !w.del) return w.v;
  var t = D && D.eng ? (k.slice(0, 2) == 'S:' ? D.eng.nhSetting : D.eng.nhConstant) : null;
  var r = (t || []).filter(function (x) { return String(x.Name) == k.slice(2); })[0];
  return r ? r.Value : null;
}
function nhSetCfg(k, v, del) {
  var r = { k: k, at: new Date().toISOString() };
  if (del) r.del = 1;
  else r.v = v;
  NH.cfg = (NH.cfg || []).filter(function (x) { return x.k != k; }).concat([r]);
  nhQueue();
}
function nhStApi() {
  return {
    c: OST.ctx(D && D.eng, NH, TODAY, typeof NR != 'undefined' ? NR : null),
    set: function (k, v) { nhSetCfg(k, v); },
    del: function (k) { nhSetCfg(k, null, true); },
    delAll: function (ks) {
      var at = new Date().toISOString();
      NH.cfg = (NH.cfg || []).filter(function (x) { return ks.indexOf(x.k) < 0; }).concat(ks.map(function (k) { return { k: k, at: at, del: 1 }; }));
      nhQueue();
    },
    redraw: function () { nhRender(); },
  };
}
/* v4.1: tab Settings = bộ dùng chung 16_settings.js (5 nhóm, công tắc, thanh tác động) */
function nhSetSection() {
  var E = D && D.eng;
  if (!E || !E.nhSetting || typeof OST == 'undefined')
    return '<section data-t="set"><h3>' + X('Settings', 'Cài đặt') + '</h3><p class="mut">' + X('Load data first.', 'Hãy nạp dữ liệu trước.') + '</p></section>';
  /* chỉ tính thanh tác động khi tab đang mở (mỗi lần tính chạy bộ tính 2 lần) */
  return '<section data-t="set"><h3>' + X('Settings', 'Cài đặt') + '</h3>' +
    (NH_TAB == 'set' ? OST.html(nhStApi().c) : '') + '</section>';
}
function nhMocType(t) {
  var i = NH_MOC.indexOf(t);
  return LANG == 'en' && i >= 0 ? NH_MOC_EN[i] : t || '';
}
function nhSaveMoc(f) {
  var msg = 'nhMocMsg',
    d = f.d.value,
    title = f.title.value.trim(),
    img = f.img.value.trim();
  var bad = [];
  if (!/^\d{4}-\d\d-\d\d$/.test(d)) bad.push(X('date', 'ngày'));
  if (!title) bad.push(X('title', 'tiêu đề'));
  if (img !== '' && !(+img >= 0 && +img % 1 === 0)) bad.push(X('ID', 'ID'));
  if (bad.length) {
    nhSay(msg, 'nhm bad', esc(X('Check: ', 'Kiểm tra lại: ') + bad.join(', ')));
    return;
  }
  var id = NH_mocEdit || 'm' + Date.now().toString(36);
  var rec = { id: id, d: d, loai: f.loai.value, title: title, story: f.story.value.trim(), img: img === '' ? null : +img, star: f.star.checked ? 1 : 0, at: new Date().toISOString() };
  NR.moc = NR.moc
    .filter(function (m) {
      return m.id != id;
    })
    .concat([rec]);
  NR.dirty = true;
  nrKeep();
  NH_mocEdit = null;
  nrSave(1).then(function (ok) {
    nhSay('nhMocMsg', ok ? 'nhm ok' : 'nhm warn', ok ? X('Saved', 'Đã lưu') : X('Saved in this browser only. Connect the Oishi folder.', 'Mới lưu trong trình duyệt. Hãy kết nối thư mục Oishi.'));
    nhRender();
  });
}
function nhDelMoc(id) {
  NR.moc = NR.moc.map(function (m) {
    return m.id == id ? { id: id, del: 1, at: new Date().toISOString() } : m;
  });
  NR.dirty = true;
  nrKeep();
  if (NH_mocEdit == id) NH_mocEdit = null;
  nrSave(1).then(nhRender);
}

/* ======================================================================
   Tính lại ngay trên web khi đổi Pull/Bỏ qua (trước khi Excel Refresh All).
   Ước tính: banner mới bật Pull trừ (Lượt cần trả, hoặc LuotPity − free pull) × CaratMoiLuot carat vào ngày đầu banner
   (hoặc hôm nay nếu banner đang chạy). Banner tắt Pull thì cộng lại đúng số Excel đã trừ.
   ====================================================================== */
/* Hằng số lấy từ Excel (sheet Hằng số + Input!B19). Số mặc định chỉ dùng khi file Excel cũ chưa có sheet đó. */
function nhK(k, def) {
  var v = D && D.hang ? D.hang[k] : null;
  return typeof v == 'number' && isFinite(v) ? v : def;
}
function nhAdjust(m) {
  if (!m || !D) return m;
  var adj = [];
  m.B.forEach(function (b) {
    var w = nhPullOf(b);
    if (!w || !w.p || b.e < TODAY) return;
    var want = w.p == 'Pull';
    if (want == b.pull) return;
    if (want) {
      var lt = b.lt > 0 ? b.lt : Math.max(0, nhK('LuotPity', 200) - (b.free || 0));
      var day = Math.max(b.s, TODAY);
      adj.push({ b: b, d: day, v: -lt * nhK('CaratMoiLuot', 150), on: 1, lt: lt });
    } else if (b.cost != null && b.ev && b.ev.length) {
      adj.push({ b: b, d: Math.min.apply(null, b.ev), v: b.cost, on: 0 });
    }
  });
  m.adj = adj.length;
  if (!adj.length) return m;
  var S = m.S.map(function (r) {
    return Object.assign({}, r);
  });
  adj.forEach(function (a) {
    S.forEach(function (r) {
      if (r.d >= a.d) r.bal += a.v;
      if (r.d == a.d) r.chi -= a.v;
    });
  });
  m.S = S;
  var ti = -1;
  S.forEach(function (r, i) {
    if (r.d <= TODAY) ti = i;
  });
  m.today = ti >= 0 ? S[ti] : S[0];
  var low = null;
  S.forEach(function (r) {
    if (r.d >= TODAY && r.d <= TODAY + 183 && (low == null || r.bal < low.bal)) low = r;
  });
  m.low = low;
  m.neg =
    S.filter(function (r) {
      return r.d >= TODAY && r.bal < 0;
    })[0] || null;
  var off = {};
  adj.forEach(function (a) {
    a.b.pull = !!a.on;
    if (!a.on) off[a.b.k] = 1;
    else {
      a.b.nt = a.d;
      a.b.lt = a.lt;
      a.b.cost = -a.v;
      a.b.ev = [a.d];
      a.b.est = 1;
    }
  });
  m.pev = m.pev
    .filter(function (e) {
      return !off[e.p.k];
    })
    .concat(
      adj
        .filter(function (a) {
          return a.on;
        })
        .map(function (a) {
          return { p: a.b, d: a.d, w: a.lt };
        }),
    );
  var bal = function (d) {
    var x = null;
    S.forEach(function (r) {
      if (r.d == d) x = r;
    });
    return x;
  };
  m.pulls = m.pulls
    .filter(function (p) {
      return !off[p.k];
    })
    .concat(
      adj
        .filter(function (a) {
          return a.on;
        })
        .map(function (a) {
          return a.b;
        }),
    );
  m.pulls.forEach(function (p) {
    var f = Math.min.apply(null, p.ev.length ? p.ev : [p.nt]),
      l = Math.max.apply(null, p.ev.length ? p.ev : [p.nt]),
      r0 = bal(f),
      r1 = bal(l);
    p.ntx = f;
    p.before = r0 ? r0.bal + r0.chi : null;
    p.after = r1 ? r1.bal : null;
  });
  m.pulls.sort(function (a, b) {
    return a.ntx - b.ntx;
  });
  m.next = m.pulls[0] || null;
  return m;
}
function nhBuild() {
  /* v3 + bộ tính web: tính lại thật (không ước tính) với Log mới nhất */
  if (D && D.eng && typeof OE != 'undefined') {
    try {
      var keep = { eng: D.eng, parity: D.parity, savedLabel: D.savedLabel, savedMs: D.savedMs, cached: D.cached, src: D.src, jsonSt: D.jsonSt, jsonMs: D.jsonMs, xlLabel: D.xlLabel };
      D = Object.assign(v3Compute(D.eng), keep);
      return build(D);
    } catch (e) {
      console.error('Bộ tính web lỗi, dùng số từ Excel', e);
    }
  }
  return nhAdjust(build(D));
}

nhLocal();
nrLocal();
