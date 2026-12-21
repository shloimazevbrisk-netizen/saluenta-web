/* Saluenta v3 — editorial motion */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Scroll progress + parallax depth
  var progress = document.getElementById("progress");
  var parallax = Array.prototype.slice.call(document.querySelectorAll("[data-parallax]"));
  var ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0) + ")";
    if (reduce) return;
    var vh = window.innerHeight;
    parallax.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var speed = parseFloat(el.getAttribute("data-parallax")) || 0;
      var offset = (r.top + r.height / 2 - vh / 2) * speed;
      var base = el.classList.contains("tile-word") && el.parentElement.matches(":hover") ? "" : "";
      el.style.transform = "translate3d(0," + (-offset).toFixed(1) + "px,0)" + base;
    });
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  update();

  // Mobile menu
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");
  function closeMenu() { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }
  burger.addEventListener("click", function () {
    burger.setAttribute("aria-expanded", String(nav.classList.toggle("open")));
  });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });

  // Curtain reveals
  var reveals = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  function swap(el, fn) {
    if (reduce || !el) { fn(); return; }
    el.classList.add("switching");
    setTimeout(function () { fn(); el.classList.remove("switching"); }, 280);
  }

  // Inquiry block
  var buyTitle = document.getElementById("buyTitle");
  var buySub = document.getElementById("buySub");
  var buyBtn = document.getElementById("buyBtn");
  var buyBtnText = document.getElementById("buyBtnText");
  var buySwap = document.getElementById("buySwap");
  var buySeg = document.querySelector(".order .seg");
  var buyMode = "retail";
  function setBuy(mode, animate) {
    if (mode === buyMode && animate) return;
    buyMode = mode;
    var w = mode === "wholesale";
    buySeg.classList.toggle("wholesale", w);
    document.getElementById("buyRetail").setAttribute("aria-selected", String(!w));
    document.getElementById("buyWholesale").setAttribute("aria-selected", String(w));
    var apply = function () {
      buyTitle.innerHTML = w ? "Wholesale<br>pricing." : "Ready<br>to order?";
      buySub.textContent = w ? "For clinics, practices, and resellers." : "Tell us what you need. We reply personally.";
      buyBtnText.textContent = w ? "Request wholesale pricing" : "Order inquiry";
      buyBtn.href = "mailto:sales@saluenta.com?subject=" + encodeURIComponent(w ? "Wholesale Pricing Request" : "Retail Order Inquiry");
    };
    if (animate) swap(buySwap, apply); else apply();
  }
  document.querySelectorAll("[data-buy]").forEach(function (b) {
    b.addEventListener("click", function () { setBuy(b.getAttribute("data-buy"), true); });
  });

  // Collection toggle
  var grid = document.getElementById("grid");
  var shopSeg = document.querySelector(".shop .seg");
  var shopMode = "retail";
  function setShop(mode) {
    if (mode === shopMode) return;
    shopMode = mode;
    var w = mode === "wholesale";
    shopSeg.classList.toggle("wholesale", w);
    document.getElementById("tabRetail").setAttribute("aria-selected", String(!w));
    document.getElementById("tabWholesale").setAttribute("aria-selected", String(w));
    grid.setAttribute("aria-labelledby", w ? "tabWholesale" : "tabRetail");
    swap(grid, function () {
      document.querySelectorAll(".tile-cta").forEach(function (a) {
        a.querySelector("span").textContent = a.getAttribute(w ? "data-wholesale" : "data-retail");
        a.setAttribute("data-mode", mode);
      });
    });
  }
  document.querySelectorAll(".shop .seg [data-mode]").forEach(function (b) {
    b.addEventListener("click", function () { setShop(b.getAttribute("data-mode")); });
  });

  // Links carrying a mode preselect the inquiry block
  document.addEventListener("click", function (e) {
    var el = e.target.closest("a[data-mode]");
    if (!el) return;
    setBuy(el.getAttribute("data-mode"), true);
    if ((el.getAttribute("href") || "") === "#wholesale") {
      e.preventDefault();
      document.getElementById("contact").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      history.replaceState(null, "", "#wholesale");
    }
  });
  function fromHash() { if (location.hash === "#wholesale") setBuy("wholesale", false); }
  window.addEventListener("hashchange", fromHash);
  fromHash();

  // Modals
  var lastFocus = null;
  function closeModal(m) { m.hidden = true; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }
  document.querySelectorAll("[data-modal]").forEach(function (b) {
    b.addEventListener("click", function () {
      var m = document.getElementById(b.getAttribute("data-modal"));
      lastFocus = b; m.hidden = false; document.body.style.overflow = "hidden";
      m.querySelector(".modal-close").focus();
    });
  });
  document.querySelectorAll(".modal").forEach(function (m) {
    m.addEventListener("click", function (e) { if (e.target === m || e.target.closest(".modal-close")) closeModal(m); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeMenu(); document.querySelectorAll(".modal:not([hidden])").forEach(closeModal); }
  });
})();
