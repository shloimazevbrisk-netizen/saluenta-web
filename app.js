/* Saluenta — interactions */
(function () {
  "use strict";

  // Header shadow on scroll
  var header = document.querySelector(".site-header");
  var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobile menu
  var menuBtn = document.getElementById("menuBtn");
  var nav = document.getElementById("nav");
  function closeMenu() {
    nav.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open menu");
  }
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });

  // Reveal on scroll
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  // Copy email
  var copyBtn = document.getElementById("copyEmail");
  copyBtn.addEventListener("click", function () {
    var text = "sales@saluenta.com";
    var done = function () {
      copyBtn.textContent = "Copied";
      setTimeout(function () { copyBtn.textContent = "Copy"; }, 1800);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
  });

  // Preselect inquiry type from channel CTAs
  document.querySelectorAll("[data-type]").forEach(function (el) {
    el.addEventListener("click", function () {
      var v = el.getAttribute("data-type") === "retail" ? "Retail / Personal" : "Wholesale / Business";
      var input = document.querySelector('input[name="type"][value="' + v + '"]');
      if (input) input.checked = true;
    });
  });

  // Inquiry form -> pre-filled mailto
  var form = document.getElementById("inquiryForm");
  var note = document.getElementById("formNote");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = form.elements.name, email = form.elements.email;
    var ok = true;
    [name, email].forEach(function (f) { f.classList.remove("invalid"); });
    if (!name.value.trim()) { name.classList.add("invalid"); ok = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { email.classList.add("invalid"); ok = false; }
    if (!ok) {
      note.textContent = "Please enter your name and a valid email address.";
      (name.value.trim() ? email : name).focus();
      return;
    }
    var type = (form.querySelector('input[name="type"]:checked') || {}).value || "General";
    var org = form.elements.org.value.trim();
    var interest = form.elements.interest.value;
    var message = form.elements.message.value.trim();
    var subject = "Saluenta inquiry: " + type + (org ? " — " + org : "");
    var body = [
      "Inquiry type: " + type,
      "Name: " + name.value.trim(),
      "Email: " + email.value.trim(),
      "Organization: " + (org || "—"),
      "Area of interest: " + interest,
      "",
      "Message:",
      message || "—",
      "",
      "— Sent from saluenta.com"
    ].join("\n");
    note.innerHTML = "Opening your email app with a pre-filled message to <strong>sales@saluenta.com</strong>. If nothing opens, email us directly.";
    window.location.href = "mailto:sales@saluenta.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  });

  // Modals
  var lastFocus = null;
  function openModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    lastFocus = document.activeElement;
    m.hidden = false;
    document.body.style.overflow = "hidden";
    m.querySelector(".modal-close").focus();
  }
  function closeModal(m) {
    m.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  document.querySelectorAll("[data-modal]").forEach(function (b) {
    b.addEventListener("click", function () { openModal(b.getAttribute("data-modal")); });
  });
  document.querySelectorAll(".modal").forEach(function (m) {
    m.addEventListener("click", function (e) {
      if (e.target === m || e.target.closest(".modal-close")) closeModal(m);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".modal:not([hidden])").forEach(closeModal);
  });
})();
