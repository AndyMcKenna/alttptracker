// Password screen for the deployed test build. Injected into dist/index.html by
// apply-site-gate.mjs, which swaps in the real password hash and disables the app's
// module scripts (type="gated-module") so the app only starts once the password is
// entered. This keeps casual visitors out; it is not real security.
(function () {
  var HASH = "__SITE_PASSWORD_HASH__";
  var KEY = "siteGateUnlocked";

  // Plain-JS SHA-256: crypto.subtle is unavailable on plain-HTTP pages.
  function sha256(text) {
    var bytes = new TextEncoder().encode(text), K = [], H = [], n = 0, p = 2, i, j;
    for (; n < 64; p++) {
      for (j = 2; j * j <= p; j++) if (p % j === 0) break;
      if (j * j > p) {
        if (n < 8) H[n] = ((Math.pow(p, 1 / 2) % 1) * 4294967296) | 0;
        K[n++] = ((Math.pow(p, 1 / 3) % 1) * 4294967296) | 0;
      }
    }
    var len = bytes.length, blocks = ((len + 8) >> 6) + 1, w = [];
    for (i = 0; i < blocks * 16; i++) w[i] = 0;
    for (i = 0; i < len; i++) w[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
    w[len >> 2] |= 0x80 << (24 - (len % 4) * 8);
    w[blocks * 16 - 1] = len * 8;
    for (i = 0; i < w.length; i += 16) {
      var W = w.slice(i, i + 16), a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        if (j >= 16) {
          var x = W[j - 15], y = W[j - 2];
          W[j] = (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[j - 16] +
            (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) + W[j - 7] | 0;
        }
        var t1 = h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[j] + W[j] | 0;
        var t2 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c)) | 0;
        h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
      }
      H = [H[0] + a | 0, H[1] + b | 0, H[2] + c | 0, H[3] + d | 0, H[4] + e | 0, H[5] + f | 0, H[6] + g | 0, H[7] + h | 0];
    }
    return H.map(function (v) { return ("0000000" + (v >>> 0).toString(16)).slice(-8); }).join("");
  }

  function startApp() {
    var gated = document.querySelectorAll('script[type="gated-module"]');
    for (var i = 0; i < gated.length; i++) {
      var s = document.createElement("script");
      s.type = "module";
      if (gated[i].hasAttribute("crossorigin")) s.crossOrigin = gated[i].getAttribute("crossorigin");
      if (gated[i].src) s.src = gated[i].src; else s.textContent = gated[i].textContent;
      document.head.appendChild(s);
    }
    // Label the launch page so nobody mistakes this for the real tracker
    if (location.pathname === "/") {
      var badge = document.createElement("div");
      badge.textContent = "Unofficial test build";
      badge.style.cssText = "position:fixed;bottom:6px;right:8px;z-index:99999;pointer-events:none;" +
        "font:12px sans-serif;color:#fff;background:rgba(180,30,30,.85);padding:2px 8px;border-radius:4px";
      document.body.appendChild(badge);
    }
  }

  function showGate() {
    var root = document.createElement("div");
    root.style.cssText = "position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;" +
      "background:#111;color:#eee;font:16px sans-serif";
    root.innerHTML =
      '<form style="display:flex;flex-direction:column;gap:10px;width:260px;text-align:center">' +
      '<div style="font-size:18px;font-weight:bold">Unofficial test build</div>' +
      '<div style="font-size:13px;color:#aaa">This is not the official Muffins tracker.</div>' +
      '<input type="password" placeholder="Password" autofocus style="padding:8px;border-radius:4px;border:1px solid #555;background:#222;color:#eee">' +
      '<button type="submit" style="padding:8px;border-radius:4px;border:0;background:#3b6;color:#000;font-weight:bold;cursor:pointer">Enter</button>' +
      '<div class="gate-error" style="font-size:13px;color:#f66;min-height:1em"></div></form>';
    document.body.appendChild(root);
    var input = root.querySelector("input");
    input.focus();
    root.querySelector("form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (sha256(input.value) === HASH) {
        try { localStorage.setItem(KEY, HASH); } catch (e) { /* storage unavailable: unlock this page only */ }
        root.remove();
        startApp();
      } else {
        root.querySelector(".gate-error").textContent = "Wrong password";
        input.select();
      }
    });
  }

  var unlocked = false;
  try { unlocked = localStorage.getItem(KEY) === HASH; } catch (e) { /* treat as locked */ }
  function run() { if (unlocked) startApp(); else showGate(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
