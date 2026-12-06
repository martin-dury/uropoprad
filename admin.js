/* =========================================================
   Spoločný kód administrácie (rezervacie, pacienti, dovolenka).
   Prihlásenie cez Supabase Auth, odhlásenie po nečinnosti,
   volania RPC. Nastavenia berie z config.js (window.URO).
   ========================================================= */
(function () {
  var U = window.URO || {};
  var BASE = String(U.SUPABASE_URL || "").replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  var KEY = U.SUPABASE_KEY || "";
  var SKEY = "uro_admin_session", IDLE_KEY = "uro_admin_last", IDLE_MINUTES = 30;
  var session = null, onReady = null;
  var $ = function (id) { return document.getElementById(id); };

  var MONTHS_GEN = ["januára", "februára", "marca", "apríla", "mája", "júna", "júla", "augusta", "septembra", "októbra", "novembra", "decembra"];
  var DOWS = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"];

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseYmd(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function toMin(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function fromMin(m) { return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
  function nowKey() { var d = new Date(); return ymd(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function nice(s) { var d = parseYmd(s); return d.getDate() + ". " + MONTHS_GEN[d.getMonth()] + " " + d.getFullYear(); }
  function niceDow(s) { var d = parseYmd(s); return DOWS[d.getDay()].charAt(0).toUpperCase() + DOWS[d.getDay()].slice(1) + ", " + d.getDate() + ". " + MONTHS_GEN[d.getMonth()]; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function msg(el, kind, html) { var n = typeof el === "string" ? $(el) : el; if (n) n.innerHTML = html ? '<div class="msg is-' + kind + '" role="' + (kind === "err" ? "alert" : "status") + '">' + html + "</div>" : ""; }
  function busy(btn, text) { btn.disabled = true; btn.setAttribute("data-label", btn.textContent); btn.innerHTML = '<span class="spinner spinner--sm keep-motion" aria-hidden="true"></span>' + esc(text); }
  function idle(btn) { btn.disabled = false; btn.textContent = btn.getAttribute("data-label") || btn.textContent; }

  /* Sviatky SR (rovnaké ako v objednanie.html a v schema.sql) */
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
        h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
        mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
  }
  function isHoliday(s) {
    var y = +s.slice(0, 4), md = s.slice(5);
    var list = ["01-01", "01-06", "05-01", "07-05", "08-29", "11-01", "12-24", "12-25", "12-26"];
    if (y !== 2026) list.push("05-08", "09-15");
    if (list.indexOf(md) > -1) return true;
    var e = easter(y), gf = new Date(e), em = new Date(e);
    gf.setDate(e.getDate() - 2); em.setDate(e.getDate() + 1);
    return s === ymd(gf) || s === ymd(em);
  }

  /* ---------- Prihlásenie ---------- */
  function saveSession(s) { session = s; try { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); } catch (e) {} }
  function loadSession() { try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { return null; } }
  function touch() { try { localStorage.setItem(IDLE_KEY, String(Date.now())); } catch (e) {} }
  function idleExpired() { try { var t = +localStorage.getItem(IDLE_KEY); return t > 0 && Date.now() - t > IDLE_MINUTES * 60000; } catch (e) { return false; } }

  function authCall(grant, body) {
    return fetch(BASE + "/auth/v1/token?grant_type=" + grant, {
      method: "POST", headers: { "Content-Type": "application/json", "apikey": KEY }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "AUTH"); return j; }); })
      .then(function (j) { var s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in - 60) * 1000, email: j.user && j.user.email }; saveSession(s); return s; });
  }
  function ensureToken() {
    if (!session) return Promise.reject(new Error("NO_SESSION"));
    if (Date.now() < session.expires_at) return Promise.resolve(session.access_token);
    return authCall("refresh_token", { refresh_token: session.refresh_token }).then(function (s) { return s.access_token; });
  }
  function rpc(fn, body) {
    return ensureToken().then(function (tok) {
      return fetch(BASE + "/rest/v1/rpc/" + fn, {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": KEY, "Authorization": "Bearer " + tok },
        body: JSON.stringify(body || {})
      });
    }).then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} if (!r.ok) throw new Error((j && j.message) || ("HTTP " + r.status)); return j; }); });
  }
  function publicRpc(fn, body) {
    return fetch(BASE + "/rest/v1/rpc/" + fn, { method: "POST", headers: { "Content-Type": "application/json", "apikey": KEY }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json(); });
  }

  function showApp() {
    $("loginCard").hidden = true; $("app").hidden = false; $("who").hidden = false;
    $("whoEmail").textContent = session.email || "";
    if (onReady) onReady();
  }
  function showLogin(text) {
    saveSession(null);
    $("loginCard").hidden = false; $("app").hidden = true; $("who").hidden = true;
    msg("loginMsg", "err", text || "");
  }
  function logout(text) {
    var tok = session && session.access_token;
    if (tok) fetch(BASE + "/auth/v1/logout", { method: "POST", headers: { "apikey": KEY, "Authorization": "Bearer " + tok } }).catch(function () {});
    showLogin(text);
  }
  function handleErr(e, where) {
    var m = String(e && e.message || "");
    if (m.indexOf("NOT_ADMIN") > -1) return showLogin("Tento účet nemá prístup do administrácie. Pridajte jeho e-mail do tabuľky staff (návod v NASTAVENIE.md).");
    if (/JWT|NO_SESSION|refresh|AUTH/.test(m)) return showLogin("Prihlásenie vypršalo, prihláste sa znova.");
    msg(where, "err", "Niečo sa nepodarilo (" + esc(m) + "). Skúste to znova.");
  }

  /* Tlačidlo, ktoré sa musí stlačiť dvakrát (namiesto confirm dialógu) */
  function confirmTwice(btn, askText, run) {
    if (btn.getAttribute("data-confirm") !== "1") {
      var orig = btn.textContent;
      btn.setAttribute("data-confirm", "1"); btn.textContent = askText;
      setTimeout(function () { if (btn.isConnected && btn.getAttribute("data-confirm") === "1") { btn.removeAttribute("data-confirm"); btn.textContent = orig; } }, 4000);
      return;
    }
    btn.removeAttribute("data-confirm");
    run();
  }

  function start(ready) {
    onReady = ready;
    $("loginForm").addEventListener("submit", function (e) {
      e.preventDefault(); msg("loginMsg");
      var btn = $("loginBtn"); busy(btn, "Prihlasujem");
      authCall("password", { email: $("l-email").value.trim(), password: $("l-pass").value })
        .then(function () { $("l-pass").value = ""; touch(); showApp(); })
        .catch(function (err) { msg("loginMsg", "err", /invalid/i.test(err.message) ? "Nesprávny e-mail alebo heslo." : "Prihlásenie sa nepodarilo: " + esc(err.message)); })
        .then(function () { idle(btn); });
    });
    $("logoutBtn").addEventListener("click", function () { logout(); });

    var lastTouch = 0;
    ["click", "keydown", "touchstart", "scroll"].forEach(function (ev) {
      window.addEventListener(ev, function () { if (session && Date.now() - lastTouch > 15000) { lastTouch = Date.now(); touch(); } }, { passive: true });
    });
    setInterval(function () { if (session && idleExpired()) logout("Boli ste odhlásení po " + IDLE_MINUTES + " minútach nečinnosti."); }, 30000);
    window.addEventListener("storage", function (e) { if (e.key === SKEY && !e.newValue && session) showLogin(); });

    document.querySelectorAll('input[type="date"], input[type="time"]').forEach(function (inp) {
      inp.addEventListener("click", function () { try { inp.showPicker(); } catch (e) {} });
    });

    if (!BASE || !KEY) {
      msg("loginMsg", "warn", "Administrácia zatiaľ nie je pripojená. Doplňte SUPABASE_URL a SUPABASE_KEY v súbore config.js.");
      $("loginBtn").disabled = true;
      return;
    }
    session = loadSession();
    if (session && idleExpired()) { logout("Boli ste odhlásení po " + IDLE_MINUTES + " minútach nečinnosti."); return; }
    if (session && session.refresh_token) ensureToken().then(function () { touch(); showApp(); }).catch(function () { showLogin(); });
  }

  window.Admin = {
    $: $, pad: pad, ymd: ymd, parseYmd: parseYmd, addDays: addDays, toMin: toMin, fromMin: fromMin, nowKey: nowKey,
    nice: nice, niceDow: niceDow, esc: esc, msg: msg, busy: busy, idle: idle, isHoliday: isHoliday,
    rpc: rpc, publicRpc: publicRpc, handleErr: handleErr, confirmTwice: confirmTwice, start: start
  };
})();
