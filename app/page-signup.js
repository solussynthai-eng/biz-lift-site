(function () {
  "use strict";
  var A = window.BizLiftAuth;
  var form = document.getElementById("signup-form");
  var msg = document.getElementById("form-msg");
  var btn = document.getElementById("signup-btn");
  var pw = document.getElementById("password");
  var confirmPw = document.getElementById("confirm");
  var bar = document.getElementById("strength-bar");
  var strengthText = document.getElementById("strength-text");
  var reqLen = document.getElementById("req-len");
  var reqMix = document.getElementById("req-mix");
  var reqExtra = document.getElementById("req-extra");

  function show(text, cls) { msg.textContent = text; msg.className = "account-msg" + (cls ? " " + cls : ""); }

  function scorePassword(v) {
    var s = 0;
    if (v.length >= 10) s++;
    if (v.length >= 14) s++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
    if (/[0-9]/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v)) s++;
    return s;
  }
  function updateStrength() {
    var v = pw.value;
    var s = scorePassword(v);
    var hasLen = v.length >= 10;
    var hasMix = /[A-Za-z]/.test(v) && /[0-9]/.test(v);
    var pct = v ? Math.max(10, Math.min(100, s * 20)) : 0;
    var label = "start typing";
    var color = "var(--warn)";
    if (v) {
      if (s <= 1) { label = "weak"; color = "#ff8b8b"; }
      else if (s === 2) { label = "fair"; color = "var(--warn)"; }
      else if (s === 3) { label = "good"; color = "#ffe08a"; }
      else { label = "strong"; color = "var(--ok)"; }
    }
    bar.style.width = pct + "%";
    bar.style.background = color;
    strengthText.textContent = "Password strength: " + label;
    reqLen.textContent = (hasLen ? "✓" : "•") + " At least 10 characters";
    reqLen.style.color = hasLen ? "var(--ok)" : "";
    reqMix.textContent = (hasMix ? "✓" : "•") + " At least one letter and one number";
    reqMix.style.color = hasMix ? "var(--ok)" : "";
    reqExtra.textContent = (s >= 3 ? "✓" : "•") + " Longer or a symbol makes it stronger";
    reqExtra.style.color = s >= 3 ? "var(--ok)" : "";
  }
  pw.addEventListener("input", updateStrength);

  // If Stripe sends the buyer back with a Checkout Session id, confirm it here.
  var params = new URLSearchParams(window.location.search);
  var sessionId = params.get("session_id");
  if (sessionId) {
    show("Checking your payment…", "");
    A.api("/api/checkout/confirm", { method: "POST", body: { session_id: sessionId } }).then(function (r) {
      if (r.ok && r.data && r.data.email) {
        document.getElementById("email").value = r.data.email;
        show("Payment confirmed. Choose a password to finish.", "ok");
      } else if (r.status === 503) {
        show("We add buyers from the payment email. Use the same email you paid with to set your password.", "");
      } else if (r.data && r.data.message) {
        show(r.data.message, r.status === 200 ? "ok" : "error");
      }
    }).catch(function () {
      show("We add buyers from the payment email. Use the same email you paid with to set your password.", "");
    });
  } else if (params.get("paid")) {
    show("Thanks. Use the same email you paid with to set your password.", "ok");
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = document.getElementById("email").value.trim();
    var name = document.getElementById("name").value.trim();
    var password = pw.value;
    var confirm = confirmPw.value;
    if (!email || !name) { show("Enter your email and your name.", "error"); return; }
    if (password.length < 10) { show("Use at least 10 characters for your password.", "error"); return; }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) { show("Use at least one letter and one number in your password.", "error"); return; }
    if (password !== confirm) { show("The two passwords do not match.", "error"); return; }
    btn.disabled = true;
    show("Setting up your account…", "");
    A.api("/api/auth/claim", { method: "POST", body: { email: email, name: name, password: password } }).then(function (r) {
      if (r.ok) {
        window.location.href = "account.html";
        return;
      }
      btn.disabled = false;
      var text = (r.data && r.data.message) || "Could not set up your account. Try again.";
      if (r.data && r.data.error === "account_exists") {
        msg.innerHTML = "";
        msg.className = "account-msg error";
        msg.appendChild(document.createTextNode("This email already has an account. "));
        var a = document.createElement("a");
        a.href = "signin.html";
        a.textContent = "Sign in instead";
        msg.appendChild(a);
        msg.appendChild(document.createTextNode("."));
        return;
      }
      show(text, "error");
    }).catch(function () {
      btn.disabled = false;
      show("Could not reach the account service. Check your connection and try again.", "error");
    });
  });
  updateStrength();
})();
