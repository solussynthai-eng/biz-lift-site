(function () {
  "use strict";
  var A = window.BizLiftAuth;
  var PRODUCT_LABELS = {
    starter: "Starter plan", growth: "Growth plan", premium: "Premium plan",
    setup: "AI Call Answer Setup", full_purchase: "AI Call Answer Full Purchase",
    ai_business_manager: "AI Business Manager", time_clock: "Time Clock",
    qr: "QR Code Maker and Business Card", invoice_chaser: "Invoice Chaser",
    quote_follower: "Quote Follower", digital_checkup: "Digital Check-Up",
    review_management: "Review and Reputation Management", keyword_check: "Keyword and Competitor Check",
    social_calendar: "Social Content Calendar", crm_setup: "CRM Setup",
    ad_pack: "Google and Meta Ad Pack", copywriting: "Copywriting", seo_audit: "SEO Audit",
    call_reply: "Call Reply", reminder: "Reminder Service", extra_page: "Extra web page",
    four_videos: "Four videos", newsletter: "Newsletter letter", partner_care: "Partner Care",
    call_answer: "Call Answer", call_desk: "Call Desk", never_miss: "Never Miss",
    booked_solid: "Booked Solid"
  };
  var TOOL_NAMES = {};
  (window.BIZLIFT_GROUPS || []).forEach(function (g) {
    g.tools.forEach(function (t) { TOOL_NAMES[t.slug] = t.name; });
  });
  var toolList = document.getElementById("tool-list");
  var workList = document.getElementById("work-list");
  var noteText = document.getElementById("note-text");
  var noteMsg = document.getElementById("note-msg");
  var workEmpty = document.getElementById("work-empty");

  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(); } catch (e) { return iso; }
  }
  function msg(el, text, cls) { el.textContent = text; el.className = "account-msg" + (cls ? " " + cls : ""); }

  function renderTools(tools) {
    toolList.textContent = "";
    if (!tools || !tools.length) {
      document.getElementById("no-tools").hidden = false;
      return;
    }
    document.getElementById("no-tools").hidden = true;
    tools.forEach(function (slug) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = A.API + "/tools/" + encodeURIComponent(slug) + "/index.html";
      a.textContent = TOOL_NAMES[slug] || slug;
      li.appendChild(a);
      toolList.appendChild(li);
    });
  }

  function renderWork(items) {
    workList.textContent = "";
    workEmpty.hidden = items.length > 0;
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "work-item";
      var head = document.createElement("div");
      head.className = "work-head";
      var name = document.createElement("strong");
      name.textContent = item.key === "note" ? "Private note" : item.key;
      var when = document.createElement("span");
      when.textContent = "Updated " + fmtDate(item.updatedAt);
      var del = document.createElement("button");
      del.type = "button";
      del.textContent = "Delete";
      del.addEventListener("click", function () {
        del.disabled = true;
        A.api("/api/work/" + encodeURIComponent(item.key), { method: "DELETE" }).then(function (r) {
          if (r.ok) { loadWork(); if (item.key === "note") { noteText.value = ""; } }
          else { del.disabled = false; }
        }).catch(function () { del.disabled = false; });
      });
      head.appendChild(name);
      head.appendChild(when);
      head.appendChild(del);
      li.appendChild(head);
      var text = document.createElement("p");
      text.className = "work-text";
      var val = item.value;
      text.textContent = (val && typeof val === "object" && "text" in val) ? String(val.text) : JSON.stringify(val);
      li.appendChild(text);
      workList.appendChild(li);
    });
  }

  function loadWork() {
    return A.api("/api/work").then(function (r) {
      if (!r.ok) { return; }
      var items = r.data.work || [];
      renderWork(items);
      var note = items.filter(function (x) { return x.key === "note"; })[0];
      noteText.value = (note && note.value && typeof note.value.text === "string") ? note.value.text : "";
    });
  }

  function boot() {
    A.api("/api/me").then(function (r) {
      if (!r.ok) {
        window.location.replace("signin.html?next=account.html");
        return;
      }
      var d = r.data;
      document.getElementById("loading-card").hidden = true;
      document.getElementById("private-area").hidden = false;
      document.getElementById("greeting").textContent = "Hello, " + d.customer.name;
      document.getElementById("acc-email").textContent = d.customer.email;
      document.getElementById("acc-expires").textContent = fmtDate(d.session.expiresAt);
      document.getElementById("acc-products").textContent = (d.products || []).map(function (p) {
        return PRODUCT_LABELS[p] || p;
      }).join(", ") || "No plan linked yet";
      renderTools(d.tools);
      loadWork();
    }).catch(function () {
      window.location.replace("signin.html?next=account.html");
    });
  }

  document.getElementById("signout-btn").addEventListener("click", function () {
    A.signOut().catch(function () {}).then(function () { window.location.href = "index.html"; });
  });

  document.getElementById("note-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var save = document.getElementById("note-save");
    save.disabled = true;
    msg(noteMsg, "Saving…", "");
    A.api("/api/work/note", { method: "PUT", body: { value: { text: noteText.value } } }).then(function (r) {
      save.disabled = false;
      if (r.ok) { msg(noteMsg, "Saved to your account.", "ok"); loadWork(); }
      else { msg(noteMsg, (r.data && r.data.message) || "Could not save. Try again.", "error"); }
    }).catch(function () {
      save.disabled = false;
      msg(noteMsg, "Could not reach the account service. Try again.", "error");
    });
  });

  document.getElementById("pw-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var m = document.getElementById("pw-msg");
    var current = document.getElementById("current-pw").value;
    var np = document.getElementById("new-pw").value;
    var np2 = document.getElementById("new-pw2").value;
    if (np.length < 10 || !/[A-Za-z]/.test(np) || !/[0-9]/.test(np)) {
      msg(m, "Use at least 10 characters with a letter and a number.", "error");
      return;
    }
    if (np !== np2) { msg(m, "The two new passwords do not match.", "error"); return; }
    var btn = document.getElementById("pw-save");
    btn.disabled = true;
    A.api("/api/auth/change-password", { method: "POST", body: { currentPassword: current, newPassword: np } }).then(function (r) {
      btn.disabled = false;
      if (r.ok) {
        msg(m, (r.data && r.data.message) || "Password changed. Sign in again.", "ok");
        document.getElementById("current-pw").value = "";
        document.getElementById("new-pw").value = "";
        document.getElementById("new-pw2").value = "";
        setTimeout(function () { window.location.href = "signin.html?next=account.html"; }, 1200);
      } else {
        msg(m, (r.data && r.data.message) || "Could not change the password.", "error");
      }
    }).catch(function () {
      btn.disabled = false;
      msg(m, "Could not reach the account service. Try again.", "error");
    });
  });

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else { boot(); }
})();
