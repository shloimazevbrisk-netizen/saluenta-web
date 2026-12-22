/* Saluenta native storefront :  shared catalog, pricing, cart, member account, header/drawer.
   Phase 1: catalog from data/products.json; cart + demo accounts in localStorage.
   Phase 2: same function names call Cloudflare Worker endpoints (see ARCHITECTURE.md). */
(function () {
  'use strict';

  var DISCLAIMER = 'Saluenta sells genuine OTC travel cooling &amp; personal care accessories only, not prescription drugs, insulin, GLP 1 medications, or Rx only devices, and is not an online pharmacy.';
  var KEYS = { cart: 'saluenta_cart_v1', accounts: 'saluenta_accounts_v1', session: 'saluenta_session_v1', orders: 'saluenta_orders_v1', checkout: 'saluenta_checkout_v1' };
  var state = { catalog: null, products: [], config: null };

  /* ---------- storage helpers ---------- */
  function lsGet(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function ssGet(key, fallback) {
    try { var v = sessionStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function ssSet(key, val) { try { sessionStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  /* ---------- formatting ---------- */
  function money(n) { return '$' + (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  /* ---------- catalog ---------- */
  function loadCatalog() {
    if (state.catalog) return Promise.resolve(state.catalog);
    return fetch('data/products.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('catalog ' + r.status); return r.json(); })
      .then(function (d) { state.catalog = d; state.products = d.products || []; state.config = d.config || {}; state.config.store_mode = d.store_mode || state.config.store_mode || 'preview';
        if (state.config.store_mode === 'waitlist') state.products.forEach(function (p) { p.stock_qty = 0; });
        return d; });
  }
  function getProduct(slug) {
    for (var i = 0; i < state.products.length; i++) if (state.products[i].slug === slug || (state.products[i].aliases || []).indexOf(slug) >= 0) return state.products[i];
    return null;
  }
  function isWaitlist() { return !!(state.config && state.config.store_mode === 'waitlist'); }
  function inStock(p) { return !!p && p.stock_qty > 0; }
  function maxQty(p) { return Math.max(0, Math.min(p.stock_qty, p.max_order_qty || p.stock_qty)); }

  /* ---------- pricing ----------
     Guest: pays guest_price at any quantity.
     Member (signed in): member retail (10% off) for 1-9 units, wholesale tiers at 10-24 and 25+. */
  function tierFor(p, qty) {
    var tiers = p.pricing_tiers || [];
    for (var i = 0; i < tiers.length; i++) {
      var t = tiers[i];
      if (qty >= t.min_qty && (t.max_qty == null || qty <= t.max_qty)) return t;
    }
    return tiers[tiers.length - 1] || { id: 'retail', label: 'Retail', unit_price: p.guest_price };
  }
  function memberUnitPrice(p, qty) { return tierFor(p, qty).unit_price; }
  function isBusiness() { var a = Auth.current(); return !!a && a.account_type === 'business' && (a.wholesale_approved !== false || (state.config && state.config.store_mode === 'preview')); }
  function effectiveTier(p, qty, member) {
    var t = tierFor(p, qty);
    if (t.id !== 'retail' && !isBusiness()) {
      var r = (p.pricing_tiers || []).filter(function (x) { return x.id === 'retail'; })[0];
      return r || t;
    }
    return t;
  }
  function memberUnitPriceEff(p, qty) { return effectiveTier(p, qty, true).unit_price; }
  function unitPrice(p, qty, member) { return member ? memberUnitPriceEff(p, qty) : p.guest_price; }
  function priceLabel(p, qty, member) {
    if (!member) return 'Guest Price';
    var t = effectiveTier(p, qty, member);
    return t.id === 'retail' ? 'Member Price' : t.label;
  }
  function bulkFrom(p) {
    var t = (p.pricing_tiers || []).filter(function (x) { return x.id !== 'retail'; })[0];
    return t ? t.unit_price : null;
  }
  function bulkMin(p) {
    var t = (p.pricing_tiers || []).filter(function (x) { return x.id !== 'retail'; })[0];
    return t ? t.min_qty : null;
  }

  /* ---------- member account (Phase 1 demo: localStorage only) ---------- */
  /* Send new member signups to Saluenta (same FormSubmit endpoint as the home page updates form).
     Non blocking: account creation never waits for, or fails because of, this request.
     The password is never sent. */
  var SIGNUP_ENDPOINT = 'https://formsubmit.co/ajax/sales@saluenta.com';
  function notifySignup(a) {
    try {
      if (typeof fetch !== 'function' || !a) return;
      var payload = {
        email: a.email,
        name: a.name,
        account_type: a.account_type === 'business' ? 'Pharmacy, Clinic or Care Facility' : 'Personal / Retail Buyer',
        source: 'saluenta.com member signup',
        _subject: 'New Saluenta Member Account',
        _captcha: 'false',
        _template: 'table',
        _honey: ''
      };
      if (a.account_type === 'business') {
        payload.business_name = a.business_name || '';
        payload.business_type = a.business_type || '';
      }
      fetch(SIGNUP_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }
  /* Waitlist CTA helpers */
  function waitlistSignupURL(p) {
    return 'account.html?mode=create&next=' + encodeURIComponent('product.html?slug=' + encodeURIComponent(p.slug));
  }
  var WAITLIST_NOTE = 'Free to join. Create a free member account and we will email you when this wallet is back, with 10% off member pricing when ordering opens.';
  var Auth = {
    current: function () {
      var s = lsGet(KEYS.session, null);
      if (!s || !s.email) return null;
      var accts = lsGet(KEYS.accounts, {});
      return accts[s.email.toLowerCase()] || null;
    },
    isMember: function () { return !!Auth.current(); },
    create: function (info) {
      var email = String(info.email || '').trim().toLowerCase();
      if (!validEmail(email)) return Promise.reject(new Error('Please enter a valid email address.'));
      if (!info.password || info.password.length < 8) return Promise.reject(new Error('Please use at least 8 characters.'));
      if (!info.name || !info.name.trim()) return Promise.reject(new Error('Please fill in your name.'));
      if (info.account_type === 'business' && !(info.business_name || '').trim()) return Promise.reject(new Error('Please fill in business name.'));
      var accts = lsGet(KEYS.accounts, {});
      if (accts[email]) return Promise.reject(new Error('An account with this email already exists. Sign in instead.'));
      return hashPassword(info.password, email).then(function (h) {
        accts[email] = {
          email: email, name: info.name.trim(), account_type: info.account_type || 'personal',
          business_name: (info.business_name || '').trim(), business_type: info.business_type || '', role: (info.role || '').trim(),
          marketing_opt_in: !!info.marketing_opt_in, resale_cert: !!info.resale_cert,
          wholesale_approved: (info.account_type === 'business') ? false : true, pass_hash: h, created_at: new Date().toISOString(), member: true
        };
        lsSet(KEYS.accounts, accts);
        lsSet(KEYS.session, { email: email, since: new Date().toISOString() });
        emit('auth');
        notifySignup(accts[email]);
        return accts[email];
      });
    },
    signIn: function (email, password) {
      email = String(email || '').trim().toLowerCase();
      var accts = lsGet(KEYS.accounts, {});
      var a = accts[email];
      if (!a) return Promise.reject(new Error('We could not find an account with that email. You can create one for free.'));
      return hashPassword(password || '', email).then(function (h) {
        if (h !== a.pass_hash) throw new Error('That password does not match. Please try again.');
        lsSet(KEYS.session, { email: email, since: new Date().toISOString() });
        emit('auth');
        return a;
      });
    },
    signOut: function () { try { localStorage.removeItem(KEYS.session); } catch (e) {} emit('auth'); }
  };
  function hashPassword(pw, salt) {
    var text = 'saluenta:' + salt + ':' + pw;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 5381; for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
    return Promise.resolve('x' + h.toString(16));
  }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }

  /* ---------- cart ---------- */
  var Cart = {
    read: function () {
      var c = lsGet(KEYS.cart, []);
      return Array.isArray(c) ? c.filter(function (i) { return i && i.slug && i.qty > 0; }) : [];
    },
    write: function (items) { lsSet(KEYS.cart, items); emit('cart'); },
    count: function () { return Cart.read().reduce(function (n, i) { return n + i.qty; }, 0); },
    add: function (slug, qty) {
      var p = getProduct(slug);
      qty = Math.max(1, parseInt(qty, 10) || 1);
      if (!p) return { ok: false, message: 'Sorry, we could not find that product.' };
      if (!inStock(p)) return { ok: false, message: 'This item is out of stock right now.' };
      var items = Cart.read();
      var line = null;
      for (var i = 0; i < items.length; i++) if (items[i].slug === slug) line = items[i];
      var want = (line ? line.qty : 0) + qty;
      var cap = maxQty(p);
      if (want > cap) {
        var left = cap - (line ? line.qty : 0);
        if (left <= 0) return { ok: false, message: 'You already have all ' + cap + ' available in your cart.' };
        return { ok: false, message: 'Only ' + cap + ' available. You can add ' + left + ' more.' };
      }
      if (line) line.qty = want; else items.push({ slug: slug, qty: qty });
      Cart.write(items);
      return { ok: true, message: 'Added to cart.' };
    },
    setQty: function (slug, qty) {
      var p = getProduct(slug);
      var items = Cart.read();
      qty = parseInt(qty, 10);
      if (isNaN(qty)) qty = 1;
      if (qty <= 0) return Cart.remove(slug);
      var cap = p ? maxQty(p) : 0;
      var capped = false;
      if (cap > 0 && qty > cap) { qty = cap; capped = true; }
      items.forEach(function (i) { if (i.slug === slug) i.qty = qty; });
      Cart.write(items);
      return { qty: qty, capped: capped, cap: cap };
    },
    remove: function (slug) { Cart.write(Cart.read().filter(function (i) { return i.slug !== slug; })); },
    clear: function () { Cart.write([]); },
    /* Detailed lines with prices for the current shopper (member or guest). */
    lines: function () {
      var member = Auth.isMember();
      return Cart.read().map(function (i) {
        var p = getProduct(i.slug);
        if (!p) return { slug: i.slug, qty: i.qty, missing: true, blocked: true, problem: 'This item is no longer available.' };
        var blocked = false, problem = '';
        if (!inStock(p)) { blocked = true; problem = 'Out of stock. Please remove it to check out.'; }
        else if (i.qty > maxQty(p)) { blocked = true; problem = 'Only ' + maxQty(p) + ' available. Please lower the quantity.'; }
        var unit = unitPrice(p, i.qty, member);
        var memberUnit = memberUnitPriceEff(p, i.qty);
        return {
          slug: p.slug, product: p, qty: i.qty, unit: unit, line_total: round2(unit * i.qty),
          guest_unit: p.guest_price, guest_total: round2(p.guest_price * i.qty),
          member_unit: memberUnit, member_total: round2(memberUnit * i.qty),
          tier: member ? effectiveTier(p, i.qty, member) : null, label: priceLabel(p, i.qty, member),
          blocked: blocked, problem: problem
        };
      });
    },
    totals: function () {
      var lines = Cart.lines();
      var member = Auth.isMember();
      var sub = 0, guestSub = 0, memberSub = 0, blocked = false, wholesale = false;
      lines.forEach(function (l) {
        if (l.missing) { blocked = true; return; }
        sub += l.line_total; guestSub += l.guest_total; memberSub += l.member_total;
        if (l.blocked) blocked = true;
        if (l.tier && l.tier.id !== 'retail') wholesale = true;
      });
      var ship = shippingFor(sub, wholesale, lines.length === 0);
      var guestShip = shippingFor(guestSub, false, lines.length === 0);
      return {
        member: member, lines: lines, count: lines.reduce(function (n, l) { return n + l.qty; }, 0),
        subtotal: round2(sub), shipping: ship, total: round2(sub + ship),
        guest_subtotal: round2(guestSub), guest_shipping: guestShip, guest_total: round2(guestSub + guestShip),
        member_subtotal: round2(memberSub),
        member_savings: round2(guestSub - memberSub),
        savings: member ? round2(guestSub - sub) : 0,
        blocked: blocked, wholesale: wholesale, empty: lines.length === 0
      };
    }
  };
  function shippingFor(subtotal, wholesale, empty) {
    var s = (state.config && state.config.shipping) || { flat_rate: 5.95, free_over: 75, wholesale_flat_rate: 12.95 };
    if (empty) return 0;
    if (wholesale) return s.wholesale_flat_rate;
    return subtotal >= s.free_over ? 0 : s.flat_rate;
  }

  /* ---------- orders (Phase 1: saved in this browser; Phase 2: Worker + D1) ---------- */
  function normId(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  var Orders = {
    all: function () { return lsGet(KEYS.orders, {}); },
    save: function (order) { var all = Orders.all(); all[order.id] = order; lsSet(KEYS.orders, all); },
    find: function (id, email) {
      var all = Orders.all();
      var want = normId(id);
      var o = null;
      Object.keys(all).forEach(function (k) { if (!o && normId(k) === want) o = all[k]; });
      if (!o) return null;
      if (email && o.customer && o.customer.email && o.customer.email.toLowerCase() !== String(email).trim().toLowerCase()) return null;
      return o;
    },
    newId: function () {
      var d = new Date();
      var ymd = String(d.getFullYear()).slice(2) + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
      var rnd = '';
      var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      var arr = new Uint32Array(4);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr); else for (var k = 0; k < 4; k++) arr[k] = Math.floor(Math.random() * 1e9);
      for (var i = 0; i < 4; i++) rnd += chars[arr[i] % chars.length];
      return 'SAL ' + ymd + ' ' + rnd;
    }
  };

  /* ---------- events ---------- */
  function emit(name) { document.dispatchEvent(new CustomEvent('saluenta:' + name)); }
  window.addEventListener('storage', function (e) {
    if (e.key === KEYS.cart) emit('cart');
    if (e.key === KEYS.session) emit('auth');
  });

  /* ---------- shared header, drawer, footer ---------- */
  var CART_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>';
  var USER_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';

  function mountChrome() {
    var page = document.body.getAttribute('data-page') || '';
    var header = document.getElementById('site-header');
    if (header) {
      header.className = 'header';
      header.innerHTML =
        '<div class="wrap header-in">' +
          '<a class="logo" href="index.html" aria-label="Saluenta home"><img src="assets/saluenta-logo-transparent.png" alt="Saluenta" width="432" height="101"></a>' +
          '<nav class="nav" aria-label="Main">' +
            '<a href="shop.html"' + (page === 'shop' || page === 'product' ? ' aria-current="page"' : '') + '>Shop</a>' +
            '<a href="track.html"' + (page === 'track' ? ' aria-current="page"' : '') + '>Track Order</a>' +
            '<a href="index.html#contact">Contact</a>' +
          '</nav>' +
          '<div class="header-actions">' +
            '<a class="hbtn hbtn-account" id="hdr-account" href="account.html">' + USER_ICON + '<span class="hbtn-text">Sign In</span></a>' +
            '<button class="hbtn hbtn-cart" id="hdr-cart" type="button" aria-haspopup="dialog" aria-controls="cart-drawer" aria-label="Open cart">' + CART_ICON + '<span class="hbtn-text">Cart</span><span class="cart-count" id="hdr-cart-count">0</span></button>' +
          '</div>' +
        '</div>' +
        '<div id="announce"></div>' +
        (state.config && (state.config.store_mode === 'preview') ? '<div class="preview-bar">Catalog preview: browse supplies, create a free member account, or request wholesale pricing. Online card ordering opens as initial stock arrives.</div>' : '') +
        (state.config && state.config.store_mode === 'waitlist' ? '<div class="preview-bar">Catalog preview: browse supplies, create a free member account, or request wholesale pricing. Online card ordering opens as initial stock arrives.</div>' : '');
    }
    var footer = document.getElementById('site-footer');
    if (footer) {
      footer.className = 'footer';
      footer.innerHTML =
        '<div class="wrap footer-grid">' +
          '<div><img src="assets/saluenta-logo-light-transparent.png" alt="Saluenta" width="432" height="101" loading="lazy"></div>' +
          '<nav class="footer-links" aria-label="Footer">' +
            '<a href="shop.html">Shop</a><a href="account.html">Your Account</a><a href="track.html">Track Order</a>' +
            '<a href="faq.html">FAQ</a><a href="policies.html#shipping">Shipping</a><a href="policies.html#returns">Returns &amp; Refunds</a>' +
            '<a href="policies.html#privacy">Privacy</a><a href="policies.html#terms">Terms</a>' +
            '<a href="mailto:support@saluenta.com">support@saluenta.com</a>' +
          '</nav>' +
        '</div>' +
        '<div class="wrap footer-disclaimer"><p>' + DISCLAIMER + '</p></div>' +
        '<div class="wrap footer-legal"><span>&copy; 2026 Saluenta</span><span>All brand names belong to their owners. Products ship in original, factory sealed packaging.</span></div>';
    }
    if (!document.getElementById('cart-drawer')) {
      var wrap = document.createElement('div');
      wrap.innerHTML =
        '<div class="drawer-backdrop" id="drawer-backdrop" hidden></div>' +
        '<aside class="drawer" id="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" hidden>' +
          '<div class="drawer-head"><h2 id="drawer-title">Your Cart</h2><button type="button" class="drawer-close" id="drawer-close" aria-label="Close cart">&times;</button></div>' +
          '<div class="drawer-body" id="drawer-body"></div>' +
          '<div class="drawer-foot" id="drawer-foot"></div>' +
        '</aside>' +
        '<div class="toast" id="toast" role="status" aria-live="polite"></div>';
      while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
    }
    var cartBtn = document.getElementById('hdr-cart');
    if (cartBtn) cartBtn.addEventListener('click', function () { openDrawer(); });
    document.getElementById('drawer-close').addEventListener('click', closeDrawer);
    document.getElementById('drawer-backdrop').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
    document.addEventListener('saluenta:cart', refreshChrome);
    document.addEventListener('saluenta:auth', refreshChrome);
    refreshChrome();
  }

  function refreshChrome() {
    var n = Cart.count();
    var c = document.getElementById('hdr-cart-count');
    if (c) { c.textContent = n; c.classList.toggle('has-items', n > 0); }
    var a = document.getElementById('hdr-account');
    if (a) {
      var m = Auth.current();
      a.querySelector('.hbtn-text').textContent = m ? 'Hi, ' + m.name.split(' ')[0] : 'Sign In';
      a.setAttribute('aria-label', m ? 'Your account' : 'Sign in or create account');
    }
    var an = document.getElementById('announce');
    if (an) {
      if (Auth.isMember()) { an.className = 'announce announce-member'; an.innerHTML = '<div class="wrap">Member pricing is on for your account.</div>'; }
      else {
        an.className = 'announce';
        an.innerHTML = '<div class="wrap"><span class="ann-desk">Members get 10% off. Create a free Saluenta Member account to unlock 10% off member pricing, plus email updates and restock alerts. Unsubscribe anytime.</span><span class="ann-mob">Members save $2.89 on FRIO.</span> <a href="account.html?mode=create"><span class="ann-desk">Create account</span><span class="ann-mob">Create free account</span></a></div>';
      }
    }
    var d = document.getElementById('cart-drawer');
    if (d && !d.hidden) renderDrawer();
  }

  function lineHTML(l, compact) {
    if (l.missing) return '<div class="cline"><div class="cline-info"><p class="cline-problem">' + esc(l.problem) + '</p><button type="button" class="link-btn" data-remove="' + esc(l.slug) + '">Remove</button></div></div>';
    var p = l.product;
    var save = l.guest_total - l.line_total;
    return '<div class="cline' + (l.blocked ? ' is-blocked' : '') + '" data-slug="' + esc(p.slug) + '">' +
      '<a class="cline-img" href="product.html?slug=' + encodeURIComponent(p.slug) + '"><img src="' + esc(p.image) + '" alt="' + esc(p.image_alt) + '" loading="lazy"></a>' +
      '<div class="cline-info">' +
        '<a class="cline-name" href="product.html?slug=' + encodeURIComponent(p.slug) + '">' + esc(p.name) + '</a>' +
        '<div class="cline-price"><span class="tier-badge' + (l.tier && l.tier.id !== 'retail' ? ' tier-wholesale' : '') + (Auth.isMember() ? ' tier-member' : '') + '">' + esc(l.label) + '</span> <strong>' + money(l.unit) + '</strong> each' +
          (Auth.isMember() && save > 0.004 ? ' <span class="save-badge">Save ' + money(save) + '</span>' : '') + '</div>' +
        (!Auth.isMember() && l.member_unit < l.guest_unit ? '<div class="cline-member-hint">Member price: ' + money(l.member_unit) + ' each</div>' : '') +
        (l.blocked ? '<p class="cline-problem">' + esc(l.problem) + '</p>' : '') +
        '<div class="cline-controls">' +
          '<div class="qty" data-qty-for="' + esc(p.slug) + '">' +
            '<button type="button" class="qty-btn" data-step="-1" aria-label="Decrease quantity">&minus;</button>' +
            '<input class="qty-input" type="number" inputmode="numeric" min="1" max="' + maxQty(p) + '" value="' + l.qty + '" aria-label="Quantity for ' + esc(p.name) + '">' +
            '<button type="button" class="qty-btn" data-step="1" aria-label="Increase quantity">+</button>' +
          '</div>' +
          '<button type="button" class="link-btn" data-remove="' + esc(p.slug) + '">Remove</button>' +
          '<span class="cline-total">' + money(l.line_total) + '</span>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function bindLineControls(root, rerender) {
    root.querySelectorAll('[data-remove]').forEach(function (b) {
      b.addEventListener('click', function () { Cart.remove(b.getAttribute('data-remove')); if (rerender) rerender(); });
    });
    root.querySelectorAll('.qty').forEach(function (q) {
      var slug = q.getAttribute('data-qty-for');
      var input = q.querySelector('.qty-input');
      q.querySelectorAll('.qty-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          var v = (parseInt(input.value, 10) || 1) + parseInt(b.getAttribute('data-step'), 10);
          var r = Cart.setQty(slug, v);
          if (r.capped) toast('Only ' + r.cap + ' available.');
          if (rerender) rerender();
        });
      });
      input.addEventListener('change', function () {
        var r = Cart.setQty(slug, input.value);
        if (r.capped) toast('Only ' + r.cap + ' available.');
        if (rerender) setTimeout(rerender, 0);
      });
    });
  }

  function memberPromptHTML(t, opts) {
    opts = opts || {};
    if (t.member || t.empty || t.member_savings <= 0.004) return '';
    var here = location.pathname.split('/').pop() || 'shop.html';
    var next = encodeURIComponent(here + (here === 'checkout.html' ? '' : location.search));
    return '<div class="member-prompt"><strong>Save ' + money(t.member_savings) + ' on this order with a free Saluenta account.</strong>' +
      '<span class="mp-body">Sign up in about 15 seconds to get 10% off member pricing, applied to this cart right away. You also get Saluenta email updates and restock alerts, and you can unsubscribe anytime.</span>' +
      '<span class="mp-actions"><a class="btn btn-ink btn-sm" href="account.html?mode=create&next=' + next + '">Create free account &amp; save ' + money(t.member_savings) + '</a> <a class="mp-link" href="account.html?next=' + next + '">Sign in</a></span>' +
      (opts.guestLink ? '<span class="mp-guest">Continue as guest</span>' : '') + '</div>';
  }

  function summaryHTML(t) {
    return '<dl class="summary">' +
      '<div><dt>Subtotal (' + t.count + ' item' + (t.count === 1 ? '' : 's') + ')</dt><dd>' + money(t.subtotal) + '</dd></div>' +
      '<div><dt>Shipping estimate</dt><dd>' + (t.shipping === 0 ? 'Free' : money(t.shipping)) + '</dd></div>' +
      (t.member && t.savings > 0.004 ? '<div class="summary-save"><dt>Member savings</dt><dd>' + money(t.savings) + '</dd></div>' : '') +
      '<div class="summary-total"><dt>Estimated total</dt><dd>' + money(t.total) + '</dd></div>' +
    '</dl>';
  }

  var drawerQueued = false;
  function renderDrawer() {
    // Re-rendering while a quantity field is being edited detaches the focused input
    // mid-blur and throws in Chrome. Defer until focus leaves the drawer body.
    var a = document.activeElement;
    var body0 = document.getElementById('drawer-body');
    if (a && a.classList && a.classList.contains('qty-input') && body0 && body0.contains(a)) {
      if (!drawerQueued) {
        drawerQueued = true;
        a.addEventListener('blur', function () { drawerQueued = false; setTimeout(renderDrawer, 0); }, { once: true });
      }
      return;
    }
    var body = document.getElementById('drawer-body');
    var foot = document.getElementById('drawer-foot');
    var t = Cart.totals();
    if (t.empty) {
      body.innerHTML = '<p class="empty-note">Your cart is empty.</p><a class="btn btn-outline" href="shop.html">Shop products</a>';
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = t.lines.map(function (l) { return lineHTML(l, true); }).join('') + memberPromptHTML(t);
    foot.innerHTML = summaryHTML(t) +
      (t.blocked ? '<p class="cline-problem">Some items need attention before checkout.</p>' : '') +
      '<a class="btn btn-ink btn-block" href="cart.html">View Cart</a>' +
      '<a class="btn btn-outline btn-block' + (t.blocked ? ' is-disabled' : '') + '" href="' + (t.blocked ? 'cart.html' : 'checkout.html') + '">' + (t.blocked ? 'Review Cart' : 'Checkout') + '</a>';
    bindLineControls(body, renderDrawer);
  }

  var lastFocus = null;
  function openDrawer() {
    renderDrawer();
    lastFocus = document.activeElement;
    document.getElementById('cart-drawer').hidden = false;
    document.getElementById('drawer-backdrop').hidden = false;
    document.body.classList.add('drawer-open');
    document.getElementById('drawer-close').focus();
  }
  function closeDrawer() {
    var d = document.getElementById('cart-drawer');
    if (!d || d.hidden) return;
    d.hidden = true;
    document.getElementById('drawer-backdrop').hidden = true;
    document.body.classList.remove('drawer-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* Stock status text */
  function stockHTML(p) {
    if (!inStock(p)) return '<span class="stock stock-out">' + (isWaitlist() ? 'Restock waitlist open' : 'Out of Stock') + '</span>';
    if (p.stock_qty <= 10) return '<span class="stock stock-low">In Stock, only ' + p.stock_qty + ' left</span>';
    return '<span class="stock stock-in">In Stock, ' + p.stock_qty + ' available</span>';
  }

  /* Side-by-side guest vs member price block */
  function priceCompareHTML(p, qty) {
    qty = qty || 1;
    var member = Auth.isMember();
    var next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    var preview = '';
    if (!inStock(p) && isWaitlist()) {
      var gw = p.guest_price;
      var mw = ((p.pricing_tiers || [])[0] || {}).unit_price;
      var dw = round2(gw - mw);
      return '<div class="price-compare">' +
        '<div class="pc-col' + (!member ? ' pc-active' : '') + '"><span class="pc-label">Guest price</span><span class="pc-price">' + money(gw) + '</span><span class="pc-sub">per unit</span></div>' +
        '<div class="pc-col pc-member' + (member ? ' pc-active' : '') + '"><span class="pc-label">Member price</span><span class="pc-price">' + money(mw) + '</span><span class="pc-sub">per unit</span></div>' +
        '</div>' +
        '<p class="pc-note"><span class="stock stock-out">Restock waitlist open.</span> ' + (!member && dw > 0.004 ? 'Save ' + money(dw) + ' (10% off) with a free Saluenta Member account. <a href="account.html?mode=create&next=' + next + '">Create a free account</a>. You also get Saluenta email updates and restock alerts, and you can unsubscribe anytime. ' : '') + 'For wholesale pricing, email <a href="mailto:sales@saluenta.com?subject=Wholesale%20Pricing">sales@saluenta.com</a>.</p>';
    }
    if (!inStock(p)) {
      return '<div class="price-compare price-oos"><div class="pc-col"><span class="pc-label">Availability</span><span class="pc-price pc-oos">' + (isWaitlist() ? 'Restock waitlist open' : 'Out of Stock') + '</span></div></div>' +
        '<p class="pc-note">Out of stock right now. Email <a href="mailto:sales@saluenta.com?subject=Restock%20Question">sales@saluenta.com</a> to ask about the next restock.</p>';
    }
    var g = p.guest_price;
    if (!member) {
      var m = (p.pricing_tiers || [])[0].unit_price;
      var diff = round2((g - m) * qty);
      return '<div class="price-compare">' +
        '<div class="pc-col pc-active"><span class="pc-label">Guest price' + preview + '</span><span class="pc-price">' + money(g) + '</span><span class="pc-sub">per unit</span></div>' +
        '<div class="pc-col pc-member"><span class="pc-label">Member price</span><span class="pc-price">' + money(m) + '</span><span class="pc-sub">per unit</span></div>' +
      '</div>' +
      (diff > 0.004 ? '<p class="pc-note pc-callout">Save ' + money(diff) + (qty > 1 ? ' on ' + qty + ' units' : ' on this item') + ' with a free Saluenta Member account. <a href="account.html?mode=create&next=' + next + '">Create a free account</a> or <a href="account.html?next=' + next + '">sign in</a>. You also get Saluenta email updates and restock alerts, and you can unsubscribe anytime.</p>' : '');
    }
    var t = effectiveTier(p, qty, true);
    var mp = t.unit_price;
    var saved = round2((g - mp) * qty);
    var wholesale = t.id !== 'retail';
    var html = '<div class="price-compare is-member">' +
      '<div class="pc-col pc-member pc-active"><span class="pc-label">' + (wholesale ? 'Your wholesale price' : 'Your member price') + preview + '</span><span class="pc-price">' + money(mp) + '</span><span class="pc-sub">per unit</span></div>' +
      '<div class="pc-col"><span class="pc-label">Guest price</span><span class="pc-price pc-struck">' + money(g) + '</span><span class="pc-sub">per unit</span></div>' +
    '</div>';
    if (wholesale) html += '<p class="pc-note pc-note-ok">Wholesale tier pricing applied for this quantity.' + (saved > 0.004 ? ' You save ' + money(saved) + ' on ' + qty + ' units.' : '') + '</p>';
    else html += '<p class="pc-note pc-note-ok">Member pricing applied.' + (saved > 0.004 ? ' You save ' + money(saved) + (qty > 1 ? ' on ' + qty + ' units' : ' on this item') + '.' : '') + '</p>';
    var raw = tierFor(p, qty);
    if (!wholesale && raw.id !== 'retail' && !isBusiness()) {
      var acct = Auth.current();
      html += '<p class="pc-note">' + (acct && acct.account_type === 'business' ? 'Wholesale pricing turns on once our sales team reviews your business account.' : 'Ordering ' + raw.min_qty + ' or more? Business accounts see wholesale pricing.') + ' <a href="mailto:sales@saluenta.com?subject=Business%20Account">Email sales</a></p>';
    } else if (!wholesale && isBusiness()) {
      var bm = bulkMin(p);
      if (bm && maxQty(p) >= bm) html += '<p class="pc-note">Wholesale tier pricing starts at ' + bm + ' units.</p>';
    }
    return html;
  }

  function tiersTableHTML(p) {
    var member = Auth.isMember();
    var biz = isBusiness();
    var rows = '<tr><td>Guest (not signed in)</td><td>Any</td><td>' + money(p.guest_price) + '</td></tr>';
    (p.pricing_tiers || []).forEach(function (t) {
      var range = t.max_qty == null ? t.min_qty + '+' : t.min_qty + ' to ' + t.max_qty;
      var who = t.id === 'retail' ? 'Member price' : 'Business wholesale: ' + t.label;
      var price;
      if (t.id === 'retail') price = money(t.unit_price) + (member ? ' <span class="save-badge">Save ' + money(p.guest_price - t.unit_price) + '</span>' : '');
      else if (biz) price = money(t.unit_price) + ' <span class="save-badge">Save ' + money(p.guest_price - t.unit_price) + '</span>';
      else price = '<span class="muted">Business accounts</span>';
      rows += '<tr data-tier="' + esc(t.id) + '"><td>' + esc(who) + '</td><td>' + range + ' units</td><td>' + price + '</td></tr>';
    });
    return '<table class="tiers"><thead><tr><th>Price level</th><th>Quantity</th><th>Price per unit</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function ready(fn) {
    loadCatalog().then(function () { mountChrome(); return fn && fn(); }).catch(function (err) {
      mountChrome();
      var m = document.getElementById('main');
      if (m) m.insertAdjacentHTML('afterbegin', '<div class="wrap"><p class="cline-problem">Sorry, the product list could not load. Please refresh the page.</p></div>');
      if (window.console) console.error(err);
    });
  }

  window.Saluenta = {
    KEYS: KEYS, ready: ready, loadCatalog: loadCatalog, getProduct: getProduct, products: function () { return state.products; }, config: function () { return state.config; },
    inStock: inStock, isWaitlist: isWaitlist, maxQty: maxQty, tierFor: tierFor, unitPrice: unitPrice, memberUnitPrice: memberUnitPrice, bulkFrom: bulkFrom, bulkMin: bulkMin,
    waitlistSignupURL: waitlistSignupURL, waitlistNote: WAITLIST_NOTE,
    isBusiness: isBusiness, storeMode: function () { return state.config.store_mode; }, Auth: Auth, Cart: Cart, Orders: Orders, money: money, esc: esc, round2: round2, validEmail: validEmail,
    stockHTML: stockHTML, priceCompareHTML: priceCompareHTML, tiersTableHTML: tiersTableHTML, lineHTML: lineHTML, bindLineControls: bindLineControls,
    memberPromptHTML: memberPromptHTML, summaryHTML: summaryHTML, toast: toast, openDrawer: openDrawer, closeDrawer: closeDrawer,
    DISCLAIMER: DISCLAIMER, ssGet: ssGet, ssSet: ssSet, lsGet: lsGet, lsSet: lsSet
  };
})();

/* Pages without their own script (FAQ, policies) still get the shared header, footer, and cart drawer. */
(function () {
  function boot() { if (!document.getElementById('hdr-cart')) Saluenta.ready(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
