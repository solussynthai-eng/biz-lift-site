/* Biz Lift customer account helper for the public /app/ pages.
   Talks to the Cloudflare Worker API at api.bizliftaisolutions.ie.
   No secret is in this file. The session is an HttpOnly cookie. */
(function () {
  "use strict";
  var API = "https://api.bizliftaisolutions.ie";

  function api(path, opts) {
    opts = opts || {};
    var o = {
      method: opts.method || "GET",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" }
    };
    if (opts.body !== undefined) { o.body = JSON.stringify(opts.body); }
    return fetch(API + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        return { ok: r.ok, status: r.status, data: data };
      });
    });
  }

  function signOut() {
    return api("/api/auth/signout", { method: "POST", body: {} });
  }

  function getMe() {
    return api("/api/me").then(function (r) { return r.ok ? r.data : null; });
  }

  function navLink(text, href) {
    var a = document.createElement("a");
    a.textContent = text;
    a.href = href;
    return a;
  }

  function addNav(me) {
    var nav = document.querySelector(".topnav");
    if (!nav || nav.getAttribute("data-account-nav") === "done") { return; }
    nav.setAttribute("data-account-nav", "done");
    if (me && me.customer) {
      if (!nav.querySelector('a[href="account.html"]')) {
        nav.appendChild(navLink("My account", "account.html"));
      }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-signout";
      btn.textContent = "Sign out";
      btn.addEventListener("click", function () {
        btn.disabled = true;
        signOut().catch(function () {}).then(function () { window.location.reload(); });
      });
      nav.appendChild(btn);
    } else {
      if (!nav.querySelector('a[href^="signin.html"]')) {
        nav.appendChild(navLink("Sign in", "signin.html"));
      }
      if (!nav.querySelector('a[href^="signup.html"]')) {
        nav.appendChild(navLink("Set my password", "signup.html"));
      }
    }
  }

  var badgeSeq = 0;
  function markCards(me) {
    if (!me || !me.tools) { return; }
    var groups = window.BIZLIFT_GROUPS || [];
    var slugById = {};
    groups.forEach(function (g) {
      g.tools.forEach(function (t) { slugById[t.id] = t.slug; });
    });
    var set = {};
    me.tools.forEach(function (s) { set[s] = true; });
    var cards = document.querySelectorAll(".tool-card");
    for (var i = 0; i < cards.length; i++) {
      var slug = slugById[cards[i].getAttribute("data-tool")];
      if (!slug || !set[slug]) { continue; }
      cards[i].classList.add("unlocked");
      var badges = cards[i].querySelector(".badges");
      if (badges && !badges.querySelector(".badge.unlocked")) {
        var b = document.createElement("span");
        b.className = "badge unlocked";
        b.textContent = "Unlocked in your account";
        badges.appendChild(b);
      }
      var links = cards[i].querySelectorAll(".card-actions a");
      for (var j = 0; j < links.length; j++) {
        if (links[j].classList.contains("buy-btn")) { continue; }
        links[j].textContent = "Open tool";
      }
    }
  }

  function safeNext(raw) {
    if (!raw) { return ""; }
    try {
      if (raw.charAt(0) === "/" || raw.indexOf("http") !== 0) {
        if (/^[A-Za-z0-9._\/-]+$/.test(raw) && raw.indexOf("//") !== 0) {
          return raw.indexOf("app/") === 0 ? raw.slice(4) : raw;
        }
        return "";
      }
      var u = new URL(raw);
      if (u.origin === "https://bizliftaisolutions.ie" && u.pathname.indexOf("/app/") === 0) {
        return u.pathname.slice(5) + u.search + u.hash;
      }
      if (u.origin === "https://api.bizliftaisolutions.ie" && u.pathname.indexOf("/tools/") === 0) {
        return raw;
      }
    } catch (e) {}
    return "";
  }

  window.BizLiftAuth = {
    API: API,
    api: api,
    signOut: signOut,
    getMe: getMe,
    safeNext: safeNext
  };

  function boot() {
    getMe().then(function (me) {
      addNav(me);
      markCards(me);
      window.dispatchEvent(new CustomEvent("bizlift-auth", { detail: me }));
    }).catch(function () {
      addNav(null);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
