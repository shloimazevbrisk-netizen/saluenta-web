/* Saluenta — minimal interactions */
(function () {
  "use strict";
  var header = document.querySelector(".header");
  var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 4); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobile menu
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");
  function closeMenu() { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }
  burger.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });

  // Reveal
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.1 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  // Inquiry block state
  var buyTitle = document.getElementById("buyTitle");
  var buySub = document.getElementById("buySub");
  var buyBtn = document.getElementById("buyBtn");
  var buyToggle = buyBtn.parentElement.querySelector(".toggle");
  var buyMode = "retail";
  function setBuy(mode) {
    buyMode = mode;
    var wholesale = mode === "wholesale";
    buyToggle.classList.toggle("wholesale", wholesale);
    document.getElementById("buyRetail").setAttribute("aria-selected", String(!wholesale));
    document.getElementById("buyWholesale").setAttribute("aria-selected", String(wholesale));
    buyTitle.textContent = wholesale ? "Wholesale pricing." : "Ready to order?";
    buySub.textContent = wholesale ? "For clinics, practices, and resellers." : "Tell us what you need. We'll reply personally.";
    buyBtn.textContent = wholesale ? "Request Wholesale Pricing" : "Order Inquiry";
    buyBtn.href = "mailto:sales@saluenta.com?subject=" + encodeURIComponent(wholesale ? "Wholesale Pricing Request" : "Retail Order Inquiry");
  }
  document.querySelectorAll("[data-buy]").forEach(function (b) {
    b.addEventListener("click", function () { setBuy(b.getAttribute("data-buy")); });
  });

  // Collection toggle
  var grid = document.getElementById("grid");
  var shopToggle = document.querySelector(".shop .toggle");
  function setShop(mode) {
    var wholesale = mode === "wholesale";
    shopToggle.classList.toggle("wholesale", wholesale);
    document.getElementById("tabRetail").setAttribute("aria-selected", String(!wholesale));
    document.getElementById("tabWholesale").setAttribute("aria-selected", String(wholesale));
    grid.setAttribute("aria-labelledby", wholesale ? "tabWholesale" : "tabRetail");
    document.querySelectorAll(".card-cta").forEach(function (a) {
      a.textContent = a.getAttribute(wholesale ? "data-wholesale" : "data-retail");
      a.setAttribute("data-mode", mode);
    });
  }
  document.querySelectorAll(".shop .toggle [data-mode]").forEach(function (b) {
    b.addEventListener("click", function () { setShop(b.getAttribute("data-mode")); });
  });

  // Links that carry a mode preselect the inquiry block
  document.addEventListener("click", function (e) {
    var el = e.target.closest("a[data-mode]");
    if (!el) return;
    var mode = el.getAttribute("data-mode");
    setBuy(mode);
    var href = el.getAttribute("href") || "";
    if (href === "#wholesale") {
      e.preventDefault();
      document.getElementById("contact").scrollIntoView({ behavior: "smooth" });
      history.replaceState(null, "", "#wholesale");
    }
  });
  function fromHash() {
    if (location.hash === "#wholesale") setBuy("wholesale");
  }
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
