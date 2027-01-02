(function () {
  "use strict";
  var form = document.getElementById("signin-form");
  var msg = document.getElementById("form-msg");
  var btn = document.getElementById("signin-btn");
  var A = window.BizLiftAuth;
  function show(text, cls) { msg.textContent = text; msg.className = "account-msg" + (cls ? " " + cls : ""); }

  A.api("/api/me").then(function (r) {
    if (r.ok) { window.location.replace("account.html"); }
  }).catch(function () {});

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = document.getElementById("email").value.trim();
    var password = document.getElementById("password").value;
    if (!email || !password) { show("Enter your email and password.", "error"); return; }
    btn.disabled = true;
    show("Signing in…", "");
    A.api("/api/auth/signin", { method: "POST", body: { email: email, password: password } }).then(function (r) {
      if (r.ok) {
        var next = A.safeNext(new URLSearchParams(window.location.search).get("next"));
        window.location.href = next || "account.html";
        return;
      }
      btn.disabled = false;
      show((r.data && r.data.message) || "Email or password is wrong.", "error");
    }).catch(function () {
      btn.disabled = false;
      show("Could not reach the account service. Check your connection and try again.", "error");
    });
  });
})();
