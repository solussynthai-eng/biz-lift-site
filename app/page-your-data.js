(function () {
  "use strict";
  var A = window.BizLiftAuth;
  var signedOut = document.getElementById("delete-signed-out");
  var form = document.getElementById("delete-form");
  var msg = document.getElementById("delete-msg");
  var btn = document.getElementById("delete-btn");

  A.api("/api/me").then(function (r) {
    if (r.ok) {
      signedOut.hidden = true;
      form.hidden = false;
    }
  }).catch(function () {});

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var pw = document.getElementById("delete-pw").value;
    if (!pw) { msg.textContent = "Enter your password."; msg.className = "account-msg error"; return; }
    btn.disabled = true;
    msg.textContent = "Deleting your account…";
    msg.className = "account-msg";
    A.api("/api/account", { method: "DELETE", body: { password: pw } }).then(function (r) {
      if (r.ok) {
        msg.textContent = "Your account and saved work are deleted. Signing you out…";
        msg.className = "account-msg ok";
        setTimeout(function () { window.location.href = "index.html"; }, 800);
      } else {
        btn.disabled = false;
        msg.textContent = (r.data && r.data.message) || "Could not delete the account. Try again.";
        msg.className = "account-msg error";
      }
    }).catch(function () {
      btn.disabled = false;
      msg.textContent = "Could not reach the account service. Try again.";
      msg.className = "account-msg error";
    });
  });
})();
