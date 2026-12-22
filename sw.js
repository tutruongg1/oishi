/* Oishi app (GitHub Pages): chạy được khi mất mạng.
   - file có ?v=<build> (css/js của app): lấy từ bộ nhớ đệm, không có mới tải;
   - còn lại cùng trang (index.html, summary.json…): lấy mạng trước, mất mạng thì dùng bản đã lưu.
     Mở app lúc mạng yếu: chờ index.html tối đa 3,5 giây rồi dùng bản đã lưu;
   - ảnh game từ trang khác (v13.0): đã xem một lần là giữ lại, lần sau hiện ngay và xem được khi mất mạng. */
var C = 'oishi-app', CI = 'oishi-anh', IMG_MAX = 300, IMG_CUT = 60, SLOW = 3500;
/* true = máy chủ ảnh cho đọc chéo trang (CORS): biết được ảnh lỗi, không lưu nhầm. media.gametora.com thì không */
var IMG = { 'gametora.com': true, 'umacalculatorimages.nyc3.cdn.digitaloceanspaces.com': true, 'media.gametora.com': false };
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

/* ảnh: lấy bản đã lưu trước. Ảnh không đọc được mã lỗi, hoặc trang gốc hay thay (bìa CM, sự kiện), thì tải lại ngầm
   1 lần mỗi khi service worker chạy, để lần mở sau có bản mới. */
var fresh = {}, puts = 0;
function imgGet(r, u) {
  var cors = IMG[u.hostname], key = u.origin + u.pathname;
  var load = function (c) {
    return (cors ? fetch(key, { mode: 'cors', credentials: 'omit' }) : fetch(r)).then(function (res) {
      if (res.ok || res.type == 'opaque') {
        var cp = res.clone();
        c.put(key, cp).then(function () { if (++puts % 20 == 1) return imgTrim(c); }).catch(function () {}); /* hết chỗ: thôi không lưu */
      }
      return res;
    });
  };
  return caches.open(CI).then(function (c) {
    return c.match(key, { ignoreVary: true }).then(function (hit) {
      if (!hit) { fresh[key] = 1; return load(c); }
      if (!fresh[key] && u.hostname != 'gametora.com') { fresh[key] = 1; load(c).catch(function () {}); }
      return hit;
    });
  });
}
/* quá IMG_MAX ảnh thì bỏ bớt ảnh lưu lâu nhất */
function imgTrim(c) {
  return c.keys().then(function (ks) {
    if (ks.length > IMG_MAX) return Promise.all(ks.slice(0, ks.length - IMG_MAX + IMG_CUT).map(function (k) { return c.delete(k); }));
  });
}

self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method != 'GET') return;
  if (u.origin != location.origin) {
    /* ảnh vẽ vào canvas (crossOrigin) từ nơi không có CORS thì để trình duyệt tự lo */
    if (r.destination == 'image' && u.hostname in IMG && (IMG[u.hostname] || r.mode == 'no-cors')) e.respondWith(imgGet(r, u));
    return;
  }
  var key = u.origin + u.pathname + (/[?&]v=/.test(u.search) ? u.search.replace(/.*([?&]v=[^&]+).*/, '$1') : '');
  if (/[?&]v=/.test(u.search)) {
    e.respondWith(caches.open(C).then(function (c) {
      return c.match(key).then(function (hit) {
        return hit || fetch(r).then(function (res) {
          if (res.ok) {
            c.put(key, res.clone());
            /* bỏ bản build cũ của cùng file */
            c.keys().then(function (ks) { ks.forEach(function (k) { var x = new URL(k.url); if (x.pathname == u.pathname && k.url != key) c.delete(k); }); });
          }
          return res;
        });
      });
    }));
    return;
  }
  var saved = function () { return caches.open(C).then(function (c) { return c.match(key); }); };
  var net = fetch(r, { cache: 'no-store' }).then(function (res) {
    if (res.ok) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(key, cp); }); }
    return res;
  }).catch(function () {
    return saved().then(function (hit) { return hit || new Response('', { status: 503, statusText: 'Offline' }); });
  });
  if (r.mode == 'navigate') {
    e.waitUntil(net.catch(function () {}));
    e.respondWith(Promise.race([net, new Promise(function (ok) { setTimeout(function () { saved().then(function (hit) { if (hit) ok(hit); }); }, SLOW); })]));
  } else e.respondWith(net);
});
