/* ===== v6.0: Oishi là MỘT app (PC + điện thoại) =====
   Cùng một bộ file dashboard chạy ở hai nơi:
   - PC (file trên máy): đọc du_lieu trong thư mục Oishi như trước, rồi tự đẩy app + summary.json lên GitHub (10_phone.js).
   - Bản trên GitHub Pages (điện thoại, hoặc bất kỳ máy nào): trang có <meta name="oishi-app" content="remote">.
     Không có thư mục: đọc summary.json (dữ liệu game đã đóng gói, không có ghi chú riêng), tự tính lại bằng cùng bộ tính
     với Log hiện tại (nhap.json), cài được như app (manifest + service worker).
   Thử trên máy: http://localhost:.../Oishi_Dashboard.html?remote=duong/den/summary.json */
var REMOTE = (function () {
  var m = document.querySelector('meta[name="oishi-app"]');
  if (m && m.content == 'remote') return { src: 'summary.json' };
  var q = new URLSearchParams(location.search).get('remote');
  if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return { src: q };
  return null;
})();
var APP_BUILD = (function () {
  var m = document.querySelector('meta[name="oishi-build"]');
  return m ? m.content : null;
})();

async function remoteFetch() {
  var r = await fetch(REMOTE.src + (REMOTE.src.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('summary.json: HTTP ' + r.status);
  return r.json();
}
function remoteShow(pub) {
  if (!pub || !pub.eng || typeof OE == 'undefined') throw new Error('summary.json has no data');
  window.__PUB = pub;
  REMOTE.gen = pub.generated;
  if (pub.ucm && typeof UCM != 'undefined') ['BT', 'U', 'S'].forEach(function (k) { if (pub.ucm[k]) Object.assign(UCM[k], pub.ucm[k]); });
  TODAY = calcToday();
  var eng = OE.unpack(pub.eng);
  var out = v3Compute(eng);
  out.eng = eng;
  out.src = 'json';
  out.remote = true;
  var ms = Date.parse(pub.game_data || pub.generated) || Date.now();
  out.savedMs = ms;
  out.savedLabel = savedLabel(ms);
  show(out);
}
async function remoteStart(quiet) {
  try {
    var pub = await remoteFetch();
    /* PC vừa đẩy code mới: tải lại trang một lần để dùng bản mới */
    if (APP_BUILD && pub.build && pub.build != APP_BUILD && !sessionStorage.getItem('oishi-rl-' + pub.build)) {
      sessionStorage.setItem('oishi-rl-' + pub.build, '1');
      location.reload();
      return;
    }
    if (quiet && REMOTE.gen == pub.generated) return;
    remoteShow(pub);
  } catch (e) {
    if (!quiet && !M) $('err').textContent = X('Could not load Oishi data: ', 'Không tải được dữ liệu Oishi: ') + ((e && e.message) || e);
  }
}

if (REMOTE) {
  document.body.classList.add('remote');
  /* không có thư mục Oishi ở đây: tắt những phần chỉ PC làm được */
  window.phoneSyncSoon = function () {};
  window.phoneSync = async function () {};
  window.compRefresh = function () {};
  $('btnPhone').onclick = null;
  $('btnReload').onclick = function () { remoteStart(); };
  var st = $('start');
  if (st) st.innerHTML = '<h1>Oishi<span style="color:var(--pink)">.</span></h1><div class="err" id="err"></div>';
  remoteStart();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState == 'visible') remoteStart(1);
  });
  setInterval(function () {
    if (document.visibilityState == 'visible') remoteStart(1);
  }, 5 * 60000);
}

/* Cài như app: manifest + service worker (chỉ khi chạy qua http/https) */
if (REMOTE && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}
