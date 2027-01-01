/* Bua Studio — site behaviour. No external libraries. */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // -------------------------------------------------------------------------
  // 1. Mobile navigation
  // -------------------------------------------------------------------------
  const navToggle = $("[data-nav-toggle]");
  const mobileNav = $("[data-mobile-nav]");
  const navLabel = $(".nav-toggle-label");

  function setNav(open) {
    if (!navToggle || !mobileNav) return;
    mobileNav.hidden = !open;
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (navLabel) navLabel.textContent = open ? "Close" : "Menu";
    document.body.classList.toggle("nav-open", open);
  }

  if (navToggle && mobileNav) {
    navToggle.addEventListener("click", () => setNav(mobileNav.hidden));
    mobileNav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setNav(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !mobileNav.hidden) {
        setNav(false);
        navToggle.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 1180) setNav(false);
    });
  }

  // -------------------------------------------------------------------------
  // 2. Scroll reveal
  // -------------------------------------------------------------------------
  const reveals = $$(".reveal");
  if (!("IntersectionObserver" in window) || reduceMotion) {
    reveals.forEach((el) => el.classList.add("is-in"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 }
    );
    reveals.forEach((el) => observer.observe(el));
  }

  // -------------------------------------------------------------------------
  // 3. Deliverable tabs (homepage)
  // -------------------------------------------------------------------------
  $$("[data-tabs]").forEach((tabs) => {
    const buttons = $$("[data-tab]", tabs);
    const panels = $$("[data-tab-panel]", tabs);
    if (!buttons.length || !panels.length) return;

    function select(index, focus) {
      buttons.forEach((b, i) => {
        const on = i === index;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      panels.forEach((p, i) => {
        p.hidden = i !== index;
        if (i !== index) {
          const v = p.querySelector("video");
          if (v && !v.paused) v.pause();
        }
      });
    }

    select(0, false);
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => select(i, false));
      b.addEventListener("keydown", (event) => {
        let next = null;
        if (event.key === "ArrowRight") next = (i + 1) % buttons.length;
        else if (event.key === "ArrowLeft") next = (i - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = buttons.length - 1;
        if (next !== null) {
          event.preventDefault();
          select(next, true);
        }
      });
    });
  });

  // -------------------------------------------------------------------------
  // 4. Demonstration video players
  // -------------------------------------------------------------------------
  $$("[data-player]").forEach((player) => {
    const video = $("[data-player-video]", player);
    const poster = $("[data-player-poster]", player);
    const playBtn = $("[data-player-play]", player);
    const stage = $(".player-stage", player);
    const toggles = $$("[data-player-src]", player);
    const caption = $("[data-player-caption]", player);
    const status = $("[data-player-status]", player);
    if (!video || !playBtn || !toggles.length) return;

    let active = toggles.find((t) => t.getAttribute("aria-pressed") === "true") || toggles[0];

    function setStatus(message) {
      if (status) status.textContent = message || "";
    }

    function loadActive() {
      const src = active.getAttribute("data-player-src");
      if (!src) return;
      if (video.getAttribute("src") !== src) {
        video.setAttribute("src", src);
        video.load();
      }
    }

    function play() {
      loadActive();
      setStatus("");
      video.hidden = false;
      if (poster) poster.hidden = true;
      playBtn.hidden = true;
      try {
        video.currentTime = 0;
      } catch (e) {
        /* not ready yet */
      }
      const promise = video.play();
      if (promise && promise.catch) {
        promise.catch(() => {
          setStatus("The video did not start automatically. Use the video controls to play it.");
        });
      }
      $$("[data-player-video]").forEach((v) => {
        if (v !== video && !v.paused) v.pause();
      });
    }

    playBtn.addEventListener("click", play);

    toggles.forEach((toggle) => {
      toggle.addEventListener("click", () => {
        if (toggle === active) return;
        toggles.forEach((t) => {
          const on = t === toggle;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-pressed", String(on));
        });
        active = toggle;
        const tall = toggle.getAttribute("data-orient") === "tall";
        if (stage) stage.classList.toggle("is-tall", tall);
        if (caption) caption.textContent = player.getAttribute(tall ? "data-note-tall" : "data-note-wide") || "";
        if (!video.hidden) {
          loadActive();
          const promise = video.play();
          if (promise && promise.catch) promise.catch(() => {});
        }
      });
    });

    video.addEventListener("error", () => {
      if (video.hidden) return;
      video.hidden = true;
      video.removeAttribute("src");
      try {
        video.load();
      } catch (e) {
        /* ignore */
      }
      if (poster) poster.hidden = false;
      playBtn.hidden = false;
      setStatus("This demonstration video could not load. Check your connection and try again.");
    });
  });

  // -------------------------------------------------------------------------
  // 5. Animated floor-plan demonstrations
  // -------------------------------------------------------------------------
  $$("[data-plan-demo]").forEach((demo) => {
    const svg = $("[data-plan-svg]", demo);
    const rooms = $$(".plan-room", svg);
    const cam = $("[data-plan-cam]", svg);
    const caption = $("[data-plan-caption]", demo);
    const button = $("[data-plan-play]", demo);
    if (!rooms.length || !button) return;

    const total = rooms.length;
    const stepDelay = reduceMotion ? 700 : 1900;
    let timers = [];

    function reset() {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
      rooms.forEach((r) => r.classList.remove("is-active", "is-done"));
      if (cam) {
        cam.classList.remove("is-on");
        cam.style.transform = "translate(0px, 0px)";
      }
    }

    function step(index) {
      rooms.forEach((room, i) => {
        room.classList.toggle("is-done", i < index);
        room.classList.toggle("is-active", i === index);
      });
      const room = rooms[index];
      const cx = Number(room.getAttribute("data-cx") || 0);
      const cy = Number(room.getAttribute("data-cy") || 0);
      if (cam) {
        cam.classList.add("is-on");
        cam.style.transform = `translate(${cx}px, ${cy}px)`;
      }
      if (caption) {
        const name = room.getAttribute("data-name") || "";
        const text = room.getAttribute("data-caption") || "";
        caption.innerHTML = `<strong>${index + 1} / ${total} · ${escapeHtml(name)}</strong><span>${escapeHtml(text)}</span>`;
      }
    }

    button.addEventListener("click", () => {
      reset();
      button.innerHTML = "<span>Playing the tour…</span>";
      rooms.forEach((_, i) => {
        timers.push(
          setTimeout(() => {
            step(i);
            if (i === total - 1) {
              button.innerHTML = "<span>Replay the tour</span>";
            }
          }, 80 + i * stepDelay)
        );
      });
    });
  });

  // -------------------------------------------------------------------------
  // 6. Portfolio category filter
  // -------------------------------------------------------------------------
  const filterBar = $("[data-filter-bar]");
  if (filterBar) {
    const chips = $$("[data-filter]", filterBar);
    const list = $("[data-demo-list]") || document;
    const cards = $$("[data-category]", list);
    const statusEl = $("[data-filter-status]", filterBar);

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const filter = chip.getAttribute("data-filter");
        chips.forEach((c) => {
          const on = c === chip;
          c.classList.toggle("is-active", on);
          c.setAttribute("aria-pressed", String(on));
        });
        let shown = 0;
        cards.forEach((card) => {
          const show = filter === "all" || card.getAttribute("data-category") === filter;
          card.hidden = !show;
          if (show) {
            shown += 1;
            card.classList.add("is-in");
          } else {
            const v = card.querySelector("video");
            if (v && !v.paused) v.pause();
          }
        });
        if (statusEl) {
          statusEl.textContent =
            filter === "all"
              ? `Showing all ${cards.length} demonstration projects`
              : `Showing ${shown} of ${cards.length} demonstration projects`;
        }
      });
    });
  }

  // -------------------------------------------------------------------------
  // 7. Enquiry forms (GForms endpoint, multipart with uploads)
  // -------------------------------------------------------------------------
  function fieldMessage(field) {
    const err = field.querySelector(".field-error");
    return err ? err.id : "";
  }

  function markError(field, message) {
    const err = field.querySelector(".field-error");
    if (!err) return;
    // Radio and checkbox fieldsets carry their error paragraph inside the fieldset.
    if (err.tagName === "P" && !field.contains(err)) return;
    err.textContent = message;
    err.hidden = false;
    if (err.id) {
      field.querySelectorAll("input, select, textarea").forEach((el) => {
        if (el.type === "hidden") return;
        if (!el.dataset.describedby) el.dataset.describedby = el.getAttribute("aria-describedby") || "";
        el.setAttribute("aria-describedby", (el.dataset.describedby ? el.dataset.describedby + " " : "") + err.id);
        el.setAttribute("aria-invalid", "true");
      });
    }
    field.classList.add("has-error");
  }

  function clearField(field) {
    const err = field.querySelector(".field-error");
    if (err) {
      err.textContent = "";
      err.hidden = true;
    }
    field.classList.remove("has-error");
    field.querySelectorAll("input, select, textarea").forEach((el) => {
      el.removeAttribute("aria-invalid");
      if (el.dataset.describedby !== undefined) {
        if (el.dataset.describedby) el.setAttribute("aria-describedby", el.dataset.describedby);
        else el.removeAttribute("aria-describedby");
      }
    });
  }

  function validateForm(form) {
    let firstInvalid = null;
    const maxFiles = Number(form.getAttribute("data-max-files") || 10);
    const maxBytes = Number(form.getAttribute("data-max-bytes") || 10 * 1024 * 1024);

    let totalFiles = 0;
    let totalBytes = 0;
    $$('input[type="file"]', form).forEach((input) => {
      Array.from(input.files || []).forEach((file) => {
        totalFiles += 1;
        totalBytes += file.size;
      });
    });

    $$(".field", form).forEach((field) => {
      const name = field.getAttribute("data-field");
      if (!name) return;
      const inputs = $$("input, select, textarea", field).filter((el) => el.type !== "hidden");
      if (!inputs.length) return;

      const type = inputs[0].type;
      const isGroup = field.hasAttribute("data-required-group");
      const required = inputs.some((el) => el.required) || isGroup;
      const checked = inputs.filter((el) => el.checked);
      const value = (inputs[0].value || "").trim();
      let message = "";

      if (type === "radio") {
        if (required && !checked.length) message = "Please choose one option.";
      } else if (type === "checkbox") {
        if (name === "consent") {
          if (required && !checked.length) message = "Please tick this box so we can reply to your enquiry.";
        } else if (required && !checked.length) {
          message = "Please tick at least one option.";
        }
      } else if (type === "file") {
        if (required && !(inputs[0].files || []).length) message = "Please attach a file.";
      } else if (required && !value) {
        message = inputs[0].tagName === "SELECT" ? "Please choose an option." : "Please fill in this field.";
      } else if (value && type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        message = "Please enter a valid email address, such as name@example.ie.";
      } else if (value && type === "url" && !/^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(value)) {
        message = "Please enter a full web address starting with http:// or https://.";
      } else if (name === "phone" && value && !/^[0-9+()\-\s]{7,}$/.test(value)) {
        message = "Please enter a phone number using digits, spaces and + only.";
      }

      if (message) {
        markError(field, message);
        if (!firstInvalid) firstInvalid = inputs[0];
      }
    });

    if (totalFiles > maxFiles || totalBytes > maxBytes) {
      const message =
        totalBytes > maxBytes
          ? `Your attachments total ${(totalBytes / (1024 * 1024)).toFixed(1)} MB. The limit is 10 MB in total and up to 10 files. Please remove a file, or send the larger files by WhatsApp or email after you submit.`
          : `Please attach no more than ${maxFiles} files. You selected ${totalFiles}.`;
      const fileFields = $$(".file-field", form);
      const target = fileFields.find((f) => (f.querySelector("input").files || []).length) || fileFields[fileFields.length - 1];
      if (target) {
        markError(target, message);
        if (!firstInvalid) firstInvalid = target.querySelector("input");
      }
    }

    return firstInvalid;
  }

  $$("[data-enquiry-form]").forEach((form) => {
    const endpoint = form.getAttribute("data-endpoint") || form.getAttribute("action");
    const urlInput = $('[name="_url"]', form);
    const nextInput = $("[data-form-next]", form);
    const status = $("[data-form-status]", form);
    const success = $("[data-form-success]", form);
    const submitBtn = form.querySelector('button[type="submit"]');
    const submitHtml = submitBtn ? submitBtn.innerHTML : "";
    const lockable = $$(".form-grid, .form-uploads-note, .form-actions", form);

    // Current page URL and same-origin thank-you page (also used by the no-JS POST fallback).
    if (urlInput) urlInput.value = window.location.href;
    if (nextInput) nextInput.value = window.location.origin + "/bua-studio/enquiry-received/";

    // Preselect an option from the query string, e.g. ?service=filmed-walkthrough
    const params = new URLSearchParams(window.location.search);
    if (params.size) {
      $$('input[type="radio"], input[type="checkbox"]', form).forEach((el) => {
        if (params.get(el.name) === el.value) el.checked = true;
      });
    }

    function setStatus(message, kind) {
      if (!status) return;
      status.textContent = message || "";
      status.hidden = !message;
      status.classList.remove("is-error", "is-ok");
      if (kind) status.classList.add(kind);
    }

    function showSuccess() {
      lockable.forEach((el) => {
        el.hidden = true;
      });
      setStatus("", null);
      if (success) {
        success.hidden = false;
        success.focus();
      }
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = submitHtml;
      }
      form.classList.add("is-sent");
      form.reset();
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.classList.contains("is-sent")) return;

      $$(".field", form).forEach(clearField);
      const firstInvalid = validateForm(form);
      if (firstInvalid) {
        setStatus("Please check the highlighted fields and try again.", "is-error");
        firstInvalid.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
        firstInvalid.focus({ preventScroll: true });
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = "<span>Sending your enquiry…</span>";
      }
      setStatus("Sending your enquiry…", null);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        let data = {};
        try {
          data = await response.json();
        } catch (e) {
          data = {};
        }
        if (data && (data.success === true || data.activation === true)) {
          showSuccess();
          return;
        }
        const reason = data && data.message ? String(data.message) : "We could not send your enquiry just now.";
        setStatus(`${reason} Please try again, or call or WhatsApp 085 137 8428, or email buastudioie@gmail.com.`, "is-error");
      } catch (error) {
        setStatus(
          "We could not send your enquiry. Check your connection and try again, or call or WhatsApp 085 137 8428, or email buastudioie@gmail.com.",
          "is-error"
        );
      }
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = submitHtml;
      }
    });

    form.addEventListener("input", (event) => {
      const field = event.target.closest(".field");
      if (field && field.classList.contains("has-error")) clearField(field);
    });
    form.addEventListener("change", (event) => {
      const field = event.target.closest(".field");
      if (field && field.classList.contains("has-error")) clearField(field);
    });
  });

  // -------------------------------------------------------------------------
  // 9. Sticky mobile CTA bar: tuck away while a primary button is on screen
  // -------------------------------------------------------------------------
  const mobileCta = $("[data-mobile-cta]");
  const primaryButtons = $$("main .btn-primary");
  if (mobileCta && primaryButtons.length && "IntersectionObserver" in window) {
    const onScreen = new Set();
    const ctaObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) onScreen.add(entry.target);
          else onScreen.delete(entry.target);
        });
        mobileCta.classList.toggle("is-tucked", onScreen.size > 0);
      },
      { threshold: 0.65 }
    );
    primaryButtons.forEach((btn) => ctaObserver.observe(btn));
  }
})();
