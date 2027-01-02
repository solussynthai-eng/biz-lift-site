/* Biz Lift AI Solutions: shared helpers for the browser business tools.
   Runs locally in the browser. No internet, no AI model, no key, no paid service.
   No form values are stored by this file. */
(function () {
  "use strict";
  var REFUSAL = "Your account is cancelled because it broke the content rules. No refund is due.";
  var SAVED_MSG = "Saved in this browser on this device. Biz Lift will reply from hello@bizliftaisolutions.ie when the mailbox is live.";
  var CHECKUP_LINE = "Want Biz Lift to send these for you every month? Ask for your written check-up.";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MONTH_LOOKUP = {};
  for (var mi = 0; mi < MONTHS.length; mi++) { MONTH_LOOKUP[MONTHS[mi].toLowerCase()] = mi + 1; }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function formatDate(d) {
    return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }

  function addDays(d, days) {
    var copy = new Date(d.getTime());
    copy.setUTCDate(copy.getUTCDate() + days);
    return copy;
  }

  function parseDate(raw, what) {
    var text = String(raw || "").trim();
    var m, day, month, year;
    if ((m = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/))) {
      day = Number(m[1]); month = Number(m[2]); year = Number(m[3]);
    } else if ((m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
      year = Number(m[1]); month = Number(m[2]); day = Number(m[3]);
    } else if ((m = text.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/))) {
      month = MONTH_LOOKUP[m[2].toLowerCase()] || 0;
      if (!month) {
        return { ok: false, error: "The " + what + " is not a date. Type it like 15/01/2027 or 2027-01-15." };
      }
      day = Number(m[1]); year = Number(m[3]);
    } else {
      return { ok: false, error: "The " + what + " is not a date. Type it like 15/01/2027 or 2027-01-15." };
    }
    if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
      return { ok: false, error: "That " + what + " is not a real date. Check the day and month, like 15/01/2027." };
    }
    var d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
      return { ok: false, error: "That " + what + " is not a real date. Check the day and month, like 15/01/2027." };
    }
    return { ok: true, date: d, text: formatDate(d) };
  }

  function parseAmount(raw, what) {
    var text = String(raw || "").trim();
    if (!text) { return { ok: false, error: "Type the " + what + "." }; }
    text = text.replace(/^(?:€|£|\$|eur|gbp|usd)\s*/i, "").replace(/\s+/g, "");
    if (text.charAt(0) === "-") {
      return { ok: false, error: "The " + what + " must be more than zero. Type it like 1250.50." };
    }
    text = text.replace(/,/g, "");
    if (!/^\d+(\.\d+)?$/.test(text)) {
      return { ok: false, error: "The " + what + " is not a number. Type it like 1250.50, with no letters." };
    }
    if (text.indexOf(".") !== -1 && text.split(".")[1].length > 2) {
      return { ok: false, error: "Type the " + what + " with no more than 2 decimal places, like 1250.50." };
    }
    var n = Number(text);
    if (!isFinite(n) || n <= 0) {
      return { ok: false, error: "The " + what + " must be more than zero. Type it like 1250.50." };
    }
    if (n >= 1000000000) {
      return { ok: false, error: "The " + what + " is too large. Type an amount under 1,000,000,000." };
    }
    return { ok: true, value: n };
  }

  function formatMoney(amount, currency) {
    var symbols = { EUR: "€", GBP: "£", USD: "$" };
    var symbol = symbols[String(currency || "EUR").toUpperCase()] || "€";
    var fixed = Number(amount).toFixed(2).split(".");
    fixed[0] = fixed[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return symbol + fixed[0] + "." + fixed[1];
  }

  function smartWord(word) {
    var hasLower = /[a-z]/.test(word);
    var hasUpper = /[A-Z]/.test(word);
    if (hasLower && hasUpper) { return word; }
    return word.toLowerCase().replace(/(^|[-'’])([a-z])/g, function (m, p, c) { return p + c.toUpperCase(); });
  }

  function titleCaseName(raw) {
    var text = String(raw || "").trim().replace(/\s+/g, " ");
    if (!text) { return ""; }
    return text.split(" ").map(smartWord).join(" ");
  }

  function cleanBusinessName(raw) {
    var text = String(raw || "").trim().replace(/\s+/g, " ");
    if (!text) { return ""; }
    var clean = titleCaseName(text);
    if (clean.toLowerCase() === "biz lift ai solutions") { return "Biz Lift AI Solutions"; }
    return clean.replace(/\bAi\b/g, "AI");
  }

  function cleanPhrase(raw) {
    return String(raw || "").trim().replace(/\s+/g, " ").replace(/\.+$/, "");
  }

  function postJson(url, body) {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store"
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!d || typeof d !== "object") { d = {}; }
        d._http = r.status;
        return d;
      });
    });
  }

  function guardCheck(toolId, text) {
    try {
      var G = window.BizLiftGuard;
      if (!G) {
        return Promise.resolve({ ok: false, error: "The content check could not run. Refresh the page and try again." });
      }
      var r = G.check(text);
      return Promise.resolve({ ok: true, blocked: !!r.blocked, refusal: REFUSAL });
    } catch (e) {
      return Promise.resolve({ ok: false, error: "The content check could not run. Refresh the page and try again." });
    }
  }

  function saveLead(toolId, email) {
    try {
      var key = "bizlift_leads_" + String(toolId || "tool");
      var list = [];
      try {
        var raw = window.localStorage.getItem(key);
        list = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(list)) { list = []; }
      } catch (e2) { list = []; }
      var lower = String(email || "").trim().toLowerCase();
      if (lower && list.indexOf(lower) === -1) { list.push(lower); }
      window.localStorage.setItem(key, JSON.stringify(list.slice(-200)));
      return Promise.resolve({ ok: true, message: SAVED_MSG });
    } catch (e) {
      return Promise.resolve({ ok: false, error: "The email could not be saved in this browser. Check that private browsing is off, then try again." });
    }
  }

  function copyFromBox(textarea, statusEl) {
    var text = textarea.value || "";
    function finish(ok) {
      statusEl.textContent = ok ? "Copied." : "Could not copy. Select the text and press Ctrl+C.";
      statusEl.className = "copy-status " + (ok ? "ok" : "bad");
      return ok;
    }
    var clipPromise;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        clipPromise = navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return false; });
      }
    } catch (e) { clipPromise = null; }
    if (clipPromise) {
      return clipPromise.then(function (ok) {
        if (ok) { return finish(true); }
        return finish(fallbackCopy(textarea, text));
      });
    }
    return Promise.resolve(finish(fallbackCopy(textarea, text)));
  }

  function fallbackCopy(textarea, text) {
    var ok = false;
    try {
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      ok = document.execCommand("copy");
    } catch (e) { ok = false; }
    return ok;
  }

  function fitCopyBoxes(root) {
    var boxes = (root || document).querySelectorAll("textarea.copybox");
    for (var i = 0; i < boxes.length; i++) {
      var ta = boxes[i];
      if (!ta.value || !ta.value.trim()) { continue; }
      ta.style.minHeight = "120px";
      ta.style.height = "auto";
      var h = ta.scrollHeight;
      if (h > 0) { ta.style.height = (h + 6) + "px"; }
    }
  }

  function wireCopyButtons(root) {
    var btns = (root || document).querySelectorAll("[data-copy]");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var ta = document.getElementById(btn.getAttribute("data-copy"));
          var st = document.getElementById(btn.getAttribute("data-status"));
          if (ta && st) { copyFromBox(ta, st); }
        });
      })(btns[i]);
    }
  }

  function wireLeadForm(opts) {
    var form = document.getElementById(opts.formId || "lead-form");
    var emailEl = document.getElementById(opts.emailId || "lead-email");
    var btn = document.getElementById(opts.btnId || "lead-btn");
    var msg = document.getElementById(opts.msgId || "lead-msg");
    if (!form || !emailEl || !btn || !msg) { return; }
    var label = btn.textContent;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      msg.textContent = "";
      msg.className = "lead-msg";
      var email = emailEl.value.trim();
      if (!email) {
        msg.classList.add("warn");
        msg.textContent = "Type your email address first, like this: name@example.com.";
        emailEl.focus();
        return;
      }
      if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) || email.length > 254) {
        msg.classList.add("warn");
        msg.textContent = "That email address looks wrong. Type it like this: name@example.com.";
        emailEl.focus();
        return;
      }
      btn.disabled = true;
      btn.textContent = "Saving…";
      saveLead(opts.tool, email).then(function (res) {
        btn.disabled = false;
        btn.textContent = label;
        if (res.blocked) {
          var refusal = opts.refusalId ? document.getElementById(opts.refusalId) : null;
          var results = opts.resultsId ? document.getElementById(opts.resultsId) : null;
          if (refusal) { refusal.classList.remove("hidden"); }
          if (results) { results.classList.add("hidden"); }
          return;
        }
        if (res.ok) {
          msg.classList.add("ok");
          msg.textContent = res.message || SAVED_MSG;
          emailEl.value = "";
        } else {
          msg.classList.add("warn");
          msg.textContent = res.error || "The email could not be saved on this PC. Try again.";
          emailEl.focus();
        }
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = label;
        msg.classList.add("warn");
        msg.textContent = "The email could not be saved on this PC. Check the hub is still open, then try again.";
      });
    });
  }

  window.BizLiftFreeTools = {
    REFUSAL: REFUSAL,
    SAVED_MSG: SAVED_MSG,
    CHECKUP_LINE: CHECKUP_LINE,
    formatDate: formatDate,
    addDays: addDays,
    parseDate: parseDate,
    parseAmount: parseAmount,
    formatMoney: formatMoney,
    titleCaseName: titleCaseName,
    cleanBusinessName: cleanBusinessName,
    cleanPhrase: cleanPhrase,
    guardCheck: guardCheck,
    saveLead: saveLead,
    copyFromBox: copyFromBox,
    wireCopyButtons: wireCopyButtons,
    wireLeadForm: wireLeadForm,
    fitCopyBoxes: fitCopyBoxes,
    searchBusinesses: function (opts) {
      opts = opts || {};
      return bfSearch(String(opts.country || ""), String(opts.town || ""), String(opts.kind || ""), Number(opts.limit) || 5);
    }
  };

  // ---------------------------------------------------------- Business Finder in the browser
  var BF = {"endpoints": ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass-api.de/api/interpreter"], "tags": {"dentist": [["amenity", "dentist"], ["healthcare", "dentist"], ["office", "dentist"]], "dental": [["amenity", "dentist"], ["healthcare", "dentist"], ["healthcare", "clinic"]], "doctor": [["amenity", "doctors"], ["healthcare", "doctor"], ["healthcare", "centre"]], "doctors": [["amenity", "doctors"], ["healthcare", "doctor"], ["healthcare", "centre"]], "gp": [["amenity", "doctors"], ["healthcare", "doctor"]], "clinic": [["amenity", "clinic"], ["healthcare", "clinic"], ["amenity", "doctors"]], "vet": [["amenity", "veterinary"], ["healthcare", "veterinary"]], "vets": [["amenity", "veterinary"], ["healthcare", "veterinary"]], "veterinary": [["amenity", "veterinary"], ["healthcare", "veterinary"]], "pharmacy": [["amenity", "pharmacy"], ["healthcare", "pharmacy"]], "chemist": [["amenity", "pharmacy"]], "cafe": [["amenity", "cafe"]], "coffee shop": [["amenity", "cafe"]], "restaurant": [["amenity", "restaurant"]], "takeaway": [["amenity", "fast_food"], ["amenity", "takeaway"]], "pub": [["amenity", "pub"], ["amenity", "bar"]], "bar": [["amenity", "bar"], ["amenity", "pub"]], "bakery": [["shop", "bakery"]], "butcher": [["shop", "butcher"]], "florist": [["shop", "florist"]], "hairdresser": [["shop", "hairdresser"], ["shop", "barber"]], "hair salon": [["shop", "hairdresser"]], "barber": [["shop", "barber"]], "barbers": [["shop", "barber"]], "beauty salon": [["shop", "beauty"], ["shop", "cosmetics"]], "gym": [["leisure", "fitness_centre"], ["amenity", "gym"]], "fitness": [["leisure", "fitness_centre"]], "plumber": [["craft", "plumber"]], "plumbers": [["craft", "plumber"]], "electrician": [["craft", "electrician"]], "electricians": [["craft", "electrician"]], "builder": [["craft", "builder"], ["craft", "carpenter"]], "builders": [["craft", "builder"], ["craft", "carpenter"]], "roofer": [["craft", "roofer"]], "painter": [["craft", "painter"]], "gardener": [["craft", "gardener"], ["leisure", "garden_centre"]], "cleaner": [["shop", "dry_cleaning"], ["office", "cleaning"]], "cleaning": [["office", "cleaning"], ["shop", "dry_cleaning"]], "mechanic": [["shop", "car_repair"], ["shop", "tyres"]], "car repair": [["shop", "car_repair"]], "garage": [["shop", "car_repair"]], "hotel": [["tourism", "hotel"]], "guest house": [["tourism", "guest_house"], ["tourism", "bed_and_breakfast"]], "estate agent": [["office", "estate_agent"]], "solicitor": [["office", "lawyer"]], "lawyer": [["office", "lawyer"]], "accountant": [["office", "accountant"]], "architect": [["office", "architect"]], "engineer": [["office", "engineer"]], "photographer": [["craft", "photographer"], ["shop", "photo"]], "tailor": [["shop", "tailor"]], "supermarket": [["shop", "supermarket"]]}, "singular": {"dentists": "dentist", "doctors": "doctor", "vets": "vet", "plumbers": "plumber", "electricians": "electrician", "builders": "builder", "barbers": "barber", "gyms": "gym", "cafes": "cafe", "restaurants": "restaurant", "hotels": "hotel", "pubs": "pub", "hairdressers": "hairdresser", "solicitors": "solicitor", "accountants": "accountant", "pharmacies": "pharmacy", "bakeries": "bakery", "butchers": "butcher", "cleaners": "cleaner", "gardeners": "gardener", "mechanics": "mechanic", "florists": "florist", "photographers": "photographer", "estate agents": "estate agent"}, "radius": {"city": 10000, "town": 6000, "village": 4000, "hamlet": 3000, "suburb": 3000, "quarter": 2500, "neighbourhood": 2500}};
  var BF_OFFLINE = "The map service is not answering now. Try again in a minute.";
  var BF_PLACE_CACHE = {};
  var BF_EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

  function bfEscape(text) { return String(text || "").replace(/([\\.^$*+?()\[\]{}|])/g, "\\$1"); }
  function bfScrub(value) { return String(value || "").replace(BF_EMAIL_RE, " ").replace(/\s+/g, " ").trim(); }
  function bfSleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  function bfOverpass(query) {
    var list = BF.endpoints;
    var idx = 0;
    function tryNext() {
      if (idx >= list.length) { return Promise.resolve(null); }
      var endpoint = list[idx++];
      function attempt(n) {
        var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;
        var body = "data=" + encodeURIComponent(query);
        return fetch(endpoint, {
          method: "POST",
          headers: { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" },
          body: body,
          signal: ctrl ? ctrl.signal : undefined
        }).then(function (r) {
          if (timer) { clearTimeout(timer); }
          if (!r.ok) {
            if (n === 0 && (r.status === 405 || r.status === 429 || r.status === 504)) {
              return bfSleep(2000).then(function () { return attempt(1); });
            }
            return tryNext();
          }
          return r.json().then(function (data) {
            if (data && Array.isArray(data.elements)) { return data; }
            return tryNext();
          }).catch(function () { return tryNext(); });
        }).catch(function () {
          if (timer) { clearTimeout(timer); }
          return tryNext();
        });
      }
      return attempt(0);
    }
    return tryNext();
  }

  function bfPickPlace(elements, town) {
    var want = String(town || "").trim().toLowerCase();
    var best = null;
    (elements || []).forEach(function (el) {
      if (!el || typeof el !== "object") { return; }
      var tags = el.tags || {};
      var name = String(tags.name || "").trim();
      var pt = String(tags.place || (el.type === "relation" ? "boundary" : ""));
      var lat = el.lat !== undefined ? el.lat : (el.center || {}).lat;
      var lon = el.lon !== undefined ? el.lon : (el.center || {}).lon;
      lat = Number(lat); lon = Number(lon);
      if (!isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) { return; }
      var score = 0;
      if (name.toLowerCase() === want) { score += 10; }
      if (pt === "city" || pt === "town") { score += 5; }
      else if (pt === "village" || pt === "suburb") { score += 3; }
      else if (pt) { score += 1; }
      if (!best || score > best.score) {
        best = { name: name, place: pt || "town", lat: lat, lon: lon, radius: BF.radius[pt] || 6000, score: score };
      }
    });
    if (best) { delete best.score; }
    return best;
  }

  function bfFindPlace(country, town) {
    var key = country.toLowerCase() + "|" + town.toLowerCase();
    var now = Date.now();
    var hit = BF_PLACE_CACHE[key];
    if (hit && now - hit.at < 600000) { return Promise.resolve({ place: hit.place, ok: true }); }
    var c = bfEscape(country), t = bfEscape(town);
    var placeTypes = "^(city|town|village|suburb|hamlet|quarter|neighbourhood)$";
    var placeQ = 'nwr["name"~"^' + t + '$",i]["place"~"' + placeTypes + '"](area.c);out center tags 12;';
    var queries = [
      '[out:json][timeout:20];area["admin_level"="2"]["boundary"="administrative"]["name:en"~"^' + c + '$",i]->.c;' + placeQ,
      '[out:json][timeout:20];area["admin_level"="2"]["boundary"="administrative"]["name"~"^' + c + '$",i]->.c;' + placeQ
    ];
    var chain = Promise.resolve(null);
    queries.forEach(function (q) {
      chain = chain.then(function (found) {
        if (found) { return found; }
        return bfOverpass(q).then(function (data) {
          if (data === null) { return { offline: true }; }
          var p = bfPickPlace(data.elements || [], town);
          return p ? { place: p } : null;
        });
      });
    });
    return chain.then(function (found) {
      if (found && found.offline) { return { place: null, ok: false }; }
      if (found && found.place) { BF_PLACE_CACHE[key] = { at: now, place: found.place }; return { place: found.place, ok: true }; }
      var q = '[out:json][timeout:20];area["admin_level"="2"]["boundary"="administrative"]["name:en"~"^' + c + '$",i]->.c;'
        + 'relation["name"~"^' + t + '$",i]["boundary"="administrative"](area.c);out center tags 6;';
      return bfOverpass(q).then(function (data) {
        if (data === null) { return { place: null, ok: false }; }
        var p2 = bfPickPlace(data.elements || [], town);
        if (p2) { BF_PLACE_CACHE[key] = { at: now, place: p2 }; }
        return { place: p2, ok: true };
      });
    });
  }

  function bfAroundQuery(tagsList, radius, lat, lon) {
    var parts = tagsList.map(function (pair) {
      return 'nwr["' + pair[0] + '"="' + pair[1] + '"]["name"](around:' + radius + ',' + lat.toFixed(6) + ',' + lon.toFixed(6) + ');';
    });
    return "[out:json][timeout:25];(" + parts.join("") + ");out center tags 100;";
  }
  function bfNameQuery(kind, radius, lat, lon) {
    var k = bfEscape(kind);
    return '[out:json][timeout:25];nwr["name"~"' + k + '",i]["name"](around:' + radius + ',' + lat.toFixed(6) + ',' + lon.toFixed(6) + ');out center tags 100;';
  }
  function bfDistanceKm(lat1, lon1, lat2, lon2) {
    var r = 6371.0088, rad = Math.PI / 180;
    var p1 = lat1 * rad, p2 = lat2 * rad;
    var dp = (lat2 - lat1) * rad, dl = (lon2 - lon1) * rad;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function bfBuildBusinesses(elements, lat, lon, kind, town, limit) {
    var found = [], seen = {};
    (elements || []).forEach(function (el) {
      if (!el || typeof el !== "object") { return; }
      var tags = el.tags || {};
      if (typeof tags !== "object") { return; }
      var name = bfScrub(tags.name);
      if (!name) { return; }
      var eid = String(el.type || "") + "/" + el.id;
      if (seen[eid]) { return; }
      var elat = el.lat !== undefined ? el.lat : (el.center || {}).lat;
      var elon = el.lon !== undefined ? el.lon : (el.center || {}).lon;
      elat = Number(elat); elon = Number(elon);
      if (!isFinite(elat) || !isFinite(elon) || elat < -90 || elat > 90 || elon < -180 || elon > 180) { elat = elon = null; }
      seen[eid] = true;
      var phone = bfScrub(tags.phone || tags["contact:phone"] || tags["contact:mobile"] || tags.mobile);
      var website = bfScrub(tags.website || tags["contact:website"] || tags.url);
      if (website.indexOf("@") !== -1 || website.toLowerCase().indexOf("mailto:") === 0) { website = ""; }
      if (website && !/^https?:\/\//i.test(website) && /^[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/|$)/.test(website)) { website = "https://" + website; }
      var street = bfScrub([tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "));
      var address = bfScrub(tags["addr:full"]) || street;
      if (!address) { address = bfScrub(tags["addr:place"]); }
      var btown = bfScrub(tags["addr:city"] || tags["addr:town"] || tags["addr:village"] || tags["addr:suburb"]);
      var townFromSearch = false;
      if (!btown) { btown = town; townFromSearch = true; }
      var label = kind;
      var keys = ["amenity", "shop", "craft", "office", "healthcare", "leisure", "tourism"];
      for (var i = 0; i < keys.length; i++) {
        if (tags[keys[i]]) { label = String(tags[keys[i]]).replace(/_/g, " ").replace(/;/g, " ").trim(); break; }
      }
      label = label ? (label.charAt(0).toUpperCase() + label.slice(1)) : kind;
      var dist = elat !== null ? bfDistanceKm(lat, lon, elat, elon) : 9999.0;
      var osmUrl = (el.type && el.id) ? ("https://www.openstreetmap.org/" + el.type + "/" + el.id) : "";
      found.push({
        name: name, kind: label, address: address, town: btown, town_from_search: townFromSearch,
        phone: phone, website: website,
        lat: elat !== null ? Math.round(elat * 1000000) / 1000000 : null,
        lon: elon !== null ? Math.round(elon * 1000000) / 1000000 : null,
        osm_url: osmUrl, distance_km: Math.round(dist * 100) / 100,
        has_website: !!website, has_phone: !!phone, has_address: !!address, has_town: !townFromSearch
      });
    });
    found.sort(function (a, b) {
      if (a.distance_km !== b.distance_km) { return a.distance_km - b.distance_km; }
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : (a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0);
    });
    return found.slice(0, limit);
  }

  function bfSearch(country, town, kind, limit) {
    return bfFindPlace(country, town).then(function (out) {
      if (!out || !out.ok) { return { ok: false, offline: true, message: BF_OFFLINE }; }
      var place = out.place;
      if (!place) {
        return { ok: false, notFound: true, error: "I could not find " + town + " in " + country + " on the map. Check the spelling of the country and town, then try again." };
      }
      var radius = Math.round(place.radius || 6000);
      var lat = Number(place.lat), lon = Number(place.lon);
      var shownTown = place.name || town;
      var lower = kind.toLowerCase();
      var key = BF.singular[lower] || lower;
      var tagsList = BF.tags[lower] || BF.tags[key];
      return Promise.resolve().then(function () {
        if (!tagsList) { return []; }
        return bfOverpass(bfAroundQuery(tagsList, radius, lat, lon)).then(function (data) {
          if (data === null) { throw new Error("offline"); }
          return data.elements || [];
        });
      }).then(function (elements) {
        if (elements && elements.length) { return elements; }
        return bfOverpass(bfNameQuery(key, radius, lat, lon)).then(function (data2) {
          if (data2 === null) { throw new Error("offline"); }
          return data2.elements || [];
        });
      }).then(function (elements) {
        return {
          ok: true, country: country, town: shownTown, kind: lower, limit: limit,
          place: { name: shownTown, lat: lat, lon: lon, radius_m: radius },
          businesses: bfBuildBusinesses(elements, lat, lon, key, shownTown, limit)
        };
      }).catch(function () {
        return { ok: false, offline: true, message: BF_OFFLINE };
      });
    });
  }

})();
