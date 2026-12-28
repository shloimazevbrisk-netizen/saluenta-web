(function () {
  'use strict';

  var ENDPOINT = 'https://formsubmit.co/ajax/sales@saluenta.com';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function $(id) { return document.getElementById(id); }

  function setupNav() {
    var btn = $('menu-btn');
    var nav = $('site-nav');
    if (!btn || !nav) return;
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Close' : 'Menu';
    });
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = 'Menu';
      });
    });
  }

  function setupFilters() {
    var buttons = document.querySelectorAll('[data-filter]');
    var cards = document.querySelectorAll('[data-category]');
    var status = $('filter-status');
    if (!buttons.length || !cards.length) return;

    function apply(filter) {
      var shown = 0;
      cards.forEach(function (card) {
        var match = filter === 'all' || card.getAttribute('data-category') === filter;
        card.hidden = !match;
        if (match) shown += 1;
      });
      buttons.forEach(function (btn) {
        var on = btn.getAttribute('data-filter') === filter;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (btn.classList.contains('cat-card')) btn.classList.toggle('is-active', on && filter !== 'all');
      });
      if (status) {
        status.textContent = filter === 'all'
          ? 'Showing all catalog preview items.'
          : 'Showing ' + filter + ' catalog preview items.';
      }
      return shown;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        apply(btn.getAttribute('data-filter'));
        var catalog = $('catalog');
        if (catalog && btn.classList.contains('cat-card')) catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    apply('all');
  }

  function selectedCategories(form) {
    return Array.prototype.map.call(form.querySelectorAll('input[name="product_categories"]:checked'), function (el) {
      return el.value;
    });
  }

  function show(msg, text, kind) {
    msg.textContent = text;
    msg.className = 'form-msg' + (kind ? ' ' + kind : '');
  }

  function bindForm(formId, buildPayload, successText) {
    var form = $(formId);
    if (!form) return;
    var msg = form.querySelector('.form-msg');
    var btn = form.querySelector('button[type="submit"]');
    var honey = form.querySelector('input[name="_honey"]');
    var fallback = 'Something went wrong. Please try again, or email sales@saluenta.com.';

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = buildPayload(form);
      if (payload.error) {
        show(msg, payload.error, 'err');
        if (payload.focus) payload.focus.focus();
        if (msg.scrollIntoView) msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (honey && honey.value) {
        form.reset();
        show(msg, successText, 'ok');
        return;
      }
      btn.disabled = true;
      var original = btn.textContent;
      btn.textContent = 'Sending';
      show(msg, '', '');
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload.data),
        signal: ctrl ? ctrl.signal : undefined
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var ok = d && (d.success === true || d.success === 'true');
          if (ok) {
            form.reset();
            if (form.dataset.product && form.product_name) form.product_name.value = form.dataset.product;
            show(msg, successText, 'ok');
          } else {
            show(msg, fallback, 'err');
          }
        })
        .catch(function () { show(msg, fallback, 'err'); })
        .then(function () {
          clearTimeout(timer);
          btn.disabled = false;
          btn.textContent = original;
        });
    });
  }

  function sellerPayload(form) {
    var business = form.business_name.value.trim();
    var type = form.business_type.value;
    var cats = selectedCategories(form);
    var website = form.website.value.trim();
    var email = form.work_email.value.trim();
    var notes = form.notes.value.trim();
    if (!business) return { error: 'Please enter your business name.', focus: form.business_name };
    if (!type) return { error: 'Please select a business type.', focus: form.business_type };
    if (!cats.length) return { error: 'Please select at least one product category.', focus: form.querySelector('input[name="product_categories"]') };
    if (!EMAIL_RE.test(email)) return { error: 'Please enter a valid work email.', focus: form.work_email };
    return {
      data: {
        form_type: 'Seller Application',
        business_name: business,
        business_type: type,
        product_categories: cats.join(', '),
        website: website,
        work_email: email,
        notes: notes,
        _subject: 'New Saluenta Seller Application',
        _captcha: 'false',
        _template: 'table',
        _honey: ''
      }
    };
  }

  function buyerPayload(form) {
    var orderType = form.order_type.value;
    var org = form.organization_name.value.trim();
    var type = form.buyer_type.value;
    var cats = selectedCategories(form);
    var email = form.work_email.value.trim();
    var notes = form.notes.value.trim();
    if (!orderType) return { error: 'Please select personal retail order or business wholesale order.', focus: form.order_type };
    if (!org) return { error: 'Please enter a name or organization.', focus: form.organization_name };
    if (!type) return { error: 'Please select a buyer type.', focus: form.buyer_type };
    if (!cats.length) return { error: 'Please select at least one product category.', focus: form.querySelector('input[name="product_categories"]') };
    if (!EMAIL_RE.test(email)) return { error: 'Please enter a valid email.', focus: form.work_email };
    return {
      data: {
        form_type: 'Buyer Inquiry',
        order_type: orderType,
        organization_name: org,
        buyer_type: type,
        product_categories: cats.join(', '),
        work_email: email,
        notes: notes,
        _subject: 'New Saluenta Buyer Inquiry',
        _captcha: 'false',
        _template: 'table',
        _honey: ''
      }
    };
  }

  function setupInquiryModal() {
    var modal = $('inquiry-modal');
    var backdrop = $('inquiry-backdrop');
    var form = $('modal-form');
    var closeBtn = $('inquiry-close');
    var productInput = $('modal-product');
    if (!modal || !backdrop || !form || !closeBtn || !productInput) return;

    var lastFocus = null;
    var lockedY = 0;

    function focusables() {
      return Array.prototype.filter.call(
        modal.querySelectorAll('button, [href], input, select, textarea'),
        function (el) { return !el.disabled && el.tabIndex !== -1 && el.type !== 'hidden'; }
      );
    }

    function openModal(productName, trigger) {
      lastFocus = trigger || document.activeElement;
      lockedY = window.scrollY || window.pageYOffset || 0;
      form.reset();
      form.dataset.product = productName || '';
      productInput.value = productName || '';
      form.querySelector('.form-msg').textContent = '';
      form.querySelector('.form-msg').className = 'form-msg';
      modal.hidden = false;
      backdrop.hidden = false;
      document.documentElement.classList.add('modal-open');
      document.body.classList.add('modal-open');
      var first = form.querySelector('input[name="order_type"]') || closeBtn;
      first.focus({ preventScroll: true });
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      backdrop.hidden = true;
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');
      window.scrollTo(0, lockedY);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    document.querySelectorAll('[data-inquire-product]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openModal(btn.getAttribute('data-inquire-product'), btn);
      });
    });

    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key !== 'Tab') return;
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  function modalPayload(form) {
    var product = form.product_name.value.trim();
    var orderType = '';
    var checked = form.querySelector('input[name="order_type"]:checked');
    if (checked) orderType = checked.value;
    var qty = parseInt(form.quantity.value, 10);
    var name = form.organization_name.value.trim();
    var email = form.work_email.value.trim();
    var notes = form.notes.value.trim();
    if (!product) return { error: 'Please choose a product from the catalog.', focus: form.product_name };
    if (!orderType) return { error: 'Please choose personal retail order or business wholesale order.', focus: form.querySelector('input[name="order_type"]') };
    if (!qty || qty < 1) return { error: 'Please enter a quantity of 1 or more.', focus: form.quantity };
    if (!name) return { error: 'Please enter a name or business name.', focus: form.organization_name };
    if (!EMAIL_RE.test(email)) return { error: 'Please enter a valid email.', focus: form.work_email };
    return {
      data: {
        form_type: 'Product Inquiry',
        product_name: product,
        order_type: orderType,
        quantity: String(qty),
        organization_name: name,
        work_email: email,
        notes: notes,
        _subject: 'New Saluenta Product Inquiry',
        _captcha: 'false',
        _template: 'table',
        _honey: ''
      }
    };
  }

  setupNav();
  setupFilters();
  setupInquiryModal();
  bindForm('seller-form', sellerPayload, 'Thank you. Your seller application was sent to Saluenta.');
  bindForm('buyer-form', buyerPayload, 'Thank you. Your inquiry was sent to Saluenta.');
  bindForm('modal-form', modalPayload, 'Thank you. Your inquiry was sent to Saluenta.');
})();
