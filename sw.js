/* Oishi app (GitHub Pages): chạy được khi mất mạng.
   - file có ?v=<build> (css/js của app): lấy từ bộ nhớ đệm, không có mới tải;
   - còn lại cùng trang (index.html, summary.json…): lấy mạng trước, mất mạng thì dùng bản đã lưu.
   Ảnh từ trang khác để trình duyệt tự lo. */
var C = 'oishi-app';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method != 'GET') return;
  if (u.origin != location.origin) return;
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
  e.respondWith(fetch(r, { cache: 'no-store' }).then(function (res) {
    if (res.ok) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(key, cp); }); }
    return res;
  }).catch(function () {
    return caches.open(C).then(function (c) { return c.match(key); }).then(function (hit) {
      return hit || new Response('', { status: 503, statusText: 'Offline' });
    });
  }));
});
