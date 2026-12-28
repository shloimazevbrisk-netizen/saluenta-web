(function () {
  'use strict';

  var ENDPOINT = 'https://formsubmit.co/ajax/sales@saluenta.com';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var shopMode = 'retail';
  var categoryFilter = 'all';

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

  function currentQuery() {
    var input = $('catalog-search');
    return input ? input.value.trim().toLowerCase() : '';
  }

  function applyCatalog() {
    var cards = document.querySelectorAll('#catalog-grid [data-category]');
    var status = $('filter-status');
    var empty = $('catalog-empty');
    var query = currentQuery();
    var shown = 0;
    cards.forEach(function (card) {
      var modes = (card.getAttribute('data-shop') || 'retail wholesale').split(/\s+/);
      var hay = ((card.getAttribute('data-search') || '') + ' ' + card.textContent).toLowerCase();
      var modeOk = modes.indexOf(shopMode) !== -1;
      var catOk = categoryFilter === 'all' || card.getAttribute('data-category') === categoryFilter;
      var queryOk = !query || hay.indexOf(query) !== -1;
      var match = modeOk && catOk && queryOk;
      card.hidden = !match;
      if (match) shown += 1;
    });
    document.querySelectorAll('[data-filter]').forEach(function (btn) {
      var on = btn.getAttribute('data-filter') === categoryFilter;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (btn.classList.contains('cat-card')) btn.classList.toggle('is-active', on && categoryFilter !== 'all');
    });
    document.querySelectorAll('[data-shop-mode]').forEach(function (btn) {
      var on = btn.getAttribute('data-shop-mode') === shopMode;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('is-active', on);
    });
    document.querySelectorAll('[data-inquire-product]').forEach(function (btn) {
      btn.textContent = shopMode === 'wholesale' ? 'Request wholesale order' : 'Request retail order';
    });
    var retailCopy = document.querySelectorAll('[data-mode-copy="retail"]');
    var wholesaleCopy = document.querySelectorAll('[data-mode-copy="wholesale"]');
    retailCopy.forEach(function (el) { el.hidden = shopMode !== 'retail'; });
    wholesaleCopy.forEach(function (el) { el.hidden = shopMode !== 'wholesale'; });
    if (status) {
      var modeLabel = shopMode === 'wholesale' ? 'wholesale' : 'retail';
      var unit = shown === 1 ? 'item' : 'items';
      status.textContent = shown
        ? 'Showing ' + shown + ' ' + modeLabel + ' ' + unit + '.'
        : 'No matching items.';
    }
    if (empty) empty.hidden = shown !== 0;
  }

  function setShopMode(mode, scroll) {
    shopMode = mode === 'wholesale' ? 'wholesale' : 'retail';
    applyCatalog();
    if (scroll) {
      var catalog = $('catalog');
      if (catalog) catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setupCatalogTools() {
    var cards = document.querySelectorAll('#catalog-grid [data-category]');
    if (!cards.length) return;

    document.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        categoryFilter = btn.getAttribute('data-filter') || 'all';
        applyCatalog();
        var catalog = $('catalog');
        if (catalog && btn.classList.contains('cat-card')) catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    document.querySelectorAll('[data-shop-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setShopMode(btn.getAttribute('data-shop-mode'), btn.hasAttribute('data-scroll-catalog'));
      });
    });

    var search = $('catalog-search');
    if (search) {
      search.addEventListener('input', applyCatalog);
    }
    var reset = $('catalog-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        categoryFilter = 'all';
        if (search) search.value = '';
        applyCatalog();
        if (search) search.focus();
      });
    }

    var params = new URLSearchParams(location.search);
    if (params.get('mode') === 'wholesale' || location.hash === '#wholesale') shopMode = 'wholesale';
    if (params.get('mode') === 'retail' || location.hash === '#retail') shopMode = 'retail';
    applyCatalog();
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

    function applyModalMode(mode) {
      var retail = form.querySelector('input[name="order_type"][value="Personal retail order"]');
      var wholesale = form.querySelector('input[name="order_type"][value="Business wholesale order"]');
      var qty = form.quantity;
      var name = form.organization_name;
      var nameLabel = $('modal-name-label');
      var qtyLabel = $('modal-qty-label');
      var qtyHint = $('modal-qty-hint');
      if (mode === 'wholesale') {
        if (wholesale) wholesale.checked = true;
        qty.value = '';
        qty.placeholder = 'Enter case or bulk quantity';
        if (qtyLabel) qtyLabel.textContent = 'Case or bulk quantity';
        if (qtyHint) qtyHint.hidden = false;
        if (nameLabel) nameLabel.textContent = 'Business name';
        name.placeholder = 'Pharmacy, clinic, or business name';
      } else {
        if (retail) retail.checked = true;
        qty.value = '1';
        qty.placeholder = '';
        if (qtyLabel) qtyLabel.textContent = 'Quantity';
        if (qtyHint) qtyHint.hidden = true;
        if (nameLabel) nameLabel.textContent = 'Your name';
        name.placeholder = 'Your name';
      }
    }

    function openModal(productName, trigger) {
      lastFocus = trigger || document.activeElement;
      lockedY = window.scrollY || window.pageYOffset || 0;
      form.reset();
      form.dataset.product = productName || '';
      productInput.value = productName || '';
      applyModalMode(shopMode);
      form.querySelector('.form-msg').textContent = '';
      form.querySelector('.form-msg').className = 'form-msg';
      modal.hidden = false;
      backdrop.hidden = false;
      document.documentElement.classList.add('modal-open');
      document.body.classList.add('modal-open');
      var first = form.querySelector('input[name="order_type"]:checked') || closeBtn;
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

    form.querySelectorAll('input[name="order_type"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        applyModalMode(radio.value === 'Business wholesale order' ? 'wholesale' : 'retail');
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
    if (!qty || qty < 1) return { error: orderType === 'Business wholesale order' ? 'Please enter a case or bulk quantity.' : 'Please enter a quantity of 1 or more.', focus: form.quantity };
    if (!name) return { error: orderType === 'Business wholesale order' ? 'Please enter a business name.' : 'Please enter your name.', focus: form.organization_name };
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
        shop_mode: shopMode,
        _subject: 'New Saluenta Product Inquiry',
        _captcha: 'false',
        _template: 'table',
        _honey: ''
      }
    };
  }

  setupNav();
  setupCatalogTools();
  setupInquiryModal();
  bindForm('seller-form', sellerPayload, 'Thank you. Your seller application was sent to Saluenta.');
  bindForm('buyer-form', buyerPayload, 'Thank you. Your inquiry was sent to Saluenta.');
  bindForm('modal-form', modalPayload, 'Thank you. Your inquiry was sent to Saluenta.');
})();
