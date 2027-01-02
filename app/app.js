(function () {
  "use strict";
  var groups = window.BIZLIFT_GROUPS || [];
  var wrap = document.getElementById("tool-groups");
  var search = document.getElementById("tool-search");
  var clearBtn = document.getElementById("clear-search");
  var countEl = document.getElementById("search-count");
  var allCards = [];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined && text !== null) { n.textContent = text; }
    return n;
  }

  function buyAttr(t) {
    return t.buyUrl || ("offers.html#" + (t.anchor || "plans"));
  }

  function render() {
    wrap.textContent = "";
    allCards = [];
    groups.forEach(function (group) {
      if (!group.tools.length) { return; }
      var section = el("section", "group");
      section.setAttribute("data-group", group.title);
      var head = el("h2", "group-head");
      head.appendChild(document.createTextNode(group.title + " "));
      head.appendChild(el("span", "count", group.tools.length + (group.tools.length === 1 ? " tool" : " tools")));
      section.appendChild(head);
      var grid = el("div", "grid");
      group.tools.forEach(function (t) {
        var card = el("article", "tool-card" + ((t.browser || t.phone) ? "" : " pc-only"));
        card.setAttribute("data-tool", t.id);
        card.appendChild(el("h3", "", t.name));
        card.appendChild(el("p", "line", t.line));
        var badges = el("div", "badges");
        badges.appendChild(el("span", "badge plan", t.planLabel));
        if (t.badge) {
          badges.appendChild(el("span", "badge ok", t.badge));
        } else {
          badges.appendChild(el("span", "badge " + ((t.browser || t.phone) ? "ok" : "pc"), (t.browser || t.phone) ? "Runs in your browser" : "Needs Gerard's PC"));
        }
        if (t.statusLabel) {
          badges.appendChild(el("span", "badge warn", t.statusLabel));
        }
        if (!t.browser && t.status !== "Ready" && t.need) {
          badges.appendChild(el("span", "badge warn", "Needs setup: " + t.need));
        }
        card.appendChild(badges);
        if (t.where) {
          card.appendChild(el("p", "where", t.where));
        } else if (t.browser) {
          card.appendChild(el("p", "where", "Works on a Mac or Windows computer. No install needed."));
        } else {
          card.appendChild(el("p", "where pc", "Runs only on Gerard's Windows PC. Contact Biz Lift to use it."));
        }
        var actions = el("div", "card-actions");
        var buy = el("a", "buy-btn card-buy", "Buy");
        buy.href = buyAttr(t);
        buy.setAttribute("aria-label", "Buy " + t.buyProduct + " — " + t.buyPrice);
        if (t.buyExternal) {
          buy.target = "_blank";
          buy.rel = "noopener";
        }
        actions.appendChild(buy);
        var link = el("a", "btn ghost", (t.browser && t.status === "Ready") ? "Open tool" : "See tool details");
        link.href = "https://api.bizliftaisolutions.ie/tools/" + t.slug + "/index.html";
        actions.appendChild(link);
        card.appendChild(actions);
        grid.appendChild(card);
        allCards.push({
          section: section,
          card: card,
          hay: (t.name + " " + t.line + " " + t.group + " " + t.plan + " " + t.need + " " + (t.browser ? "browser mac windows" : "pc gerard")).toLowerCase()
        });
      });
      section.appendChild(grid);
      wrap.appendChild(section);
    });
    applyFilter();
  }

  function applyFilter() {
    var q = String(search && search.value || "").trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var shown = 0;
    var groupShown = {};
    allCards.forEach(function (item) {
      var ok = true;
      for (var i = 0; i < terms.length; i++) {
        if (item.hay.indexOf(terms[i]) === -1) { ok = false; break; }
      }
      item.card.style.display = ok ? "" : "none";
      if (ok) {
        shown++;
        groupShown[item.section.getAttribute("data-group")] = (groupShown[item.section.getAttribute("data-group")] || 0) + 1;
      }
    });
    var sections = wrap.querySelectorAll(".group");
    for (var s = 0; s < sections.length; s++) {
      var name = sections[s].getAttribute("data-group");
      sections[s].classList.toggle("hidden", !(groupShown[name] || 0));
    }
    if (countEl) {
      countEl.textContent = q ? ("Showing " + shown + " of " + allCards.length + " tools for \"" + String(search.value).trim() + "\"") : ("Showing all " + allCards.length + " tools");
    }
  }

  if (search) {
    search.addEventListener("input", applyFilter);
    search.addEventListener("search", applyFilter);
  }
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      if (search) { search.value = ""; applyFilter(); search.focus(); }
    });
  }
  render();
})();
