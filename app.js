/* Saluenta v4 */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Mobile menu
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");
  function closeMenu() { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }
  burger.addEventListener("click", function () {
    burger.setAttribute("aria-expanded", String(nav.classList.toggle("open")));
  });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });

  // Reveals
  var reveals = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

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
