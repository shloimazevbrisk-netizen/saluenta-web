(function () {
  var S = window.Saluenta;
  var DISCLAIMER = 'Saluenta sells genuine OTC travel cooling &amp; personal care accessories only—not prescription drugs, insulin, GLP-1 medications, or Rx-only devices, and is not an online pharmacy.';
  var STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
  S.ready(function () {
    var root = document.getElementById('checkout-root');
    var info = S.ssGet('saluenta_checkout_v1', { buyer_type: 'retail', email: '', name: '', business_name: '', po_number: '', address1: '', address2: '', city: '', state: '', zip: '', phone: '' });
    var step = 1;
    var placed = null;

    function setSteps(n) {
      document.querySelectorAll('.step-pill').forEach(function (el) {
        var s = +el.getAttribute('data-step');
        el.className = 'step-pill' + (s === n ? ' active' : (s < n ? ' done' : ''));
        if (s === n) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
      });
    }
    function miniLines(t) {
      return '<div class="mini-lines">' + t.lines.map(function (l) {
        if (l.missing) return '';
        return '<div class="mini-line"><span>' + l.qty + ' &times; ' + S.esc(l.product.name) + '<br><span class="tier-badge' + (t.member ? ' tier-member' : '') + (l.tier && l.tier.id !== 'retail' ? ' tier-wholesale' : '') + '">' + S.esc(l.label) + '</span> ' + S.money(l.unit) + ' each</span><span>' + S.money(l.line_total) + '</span></div>';
      }).join('') + '</div>';
    }
    function sidePanel(t) {
      return '<aside class="panel"><h2>Order Summary</h2>' + miniLines(t) + S.summaryHTML(t) + '</aside>';
    }

    function safeRender() {
      var a = document.activeElement;
      if (a && a.classList && a.classList.contains('qty-input')) {
        // Wait until the shopper leaves the quantity field, then re-render once.
        if (!safeRender.waiting) {
          safeRender.waiting = true;
          a.addEventListener('blur', function () { safeRender.waiting = false; setTimeout(safeRender, 0); }, { once: true });
        }
        return;
      }
      render();
    }
    function render() {
      setSteps(step);
      if (step === 4 && placed) return renderConfirm();
      var t = S.Cart.totals();
      if (t.empty) {
        root.innerHTML = '<div style="margin-top:24px"><p class="empty-note">Your cart is empty, so there is nothing to check out.</p><a class="btn btn-ink btn-sm" href="shop.html">Shop products</a></div>';
        return;
      }
      if (step === 1) renderReview(t);
      else if (step === 2) renderInfo(t);
      else renderPayment(t);
      window.scrollTo(0, 0);
    }

    /* Step 1: Cart Review */
    function renderReview(t) {
      var acct = S.Auth.current();
      root.innerHTML = '<div class="co-layout"><div class="co-step"><h2>Review your cart</h2>' +
        (acct ? '<p class="notice">Signed in as ' + S.esc(acct.email) + '. ' + (S.isBusiness() ? 'Business account: member and wholesale tier pricing applied.' : 'Member pricing applied.') + '</p>'
              : '<p class="notice">You are checking out as a guest. <a href="account.html?next=checkout.html" style="text-decoration:underline">Sign in</a> to use member pricing.</p>') +
        '<div class="lines" style="margin-top:14px" id="co-lines">' + t.lines.map(function (l) { return S.lineHTML(l); }).join('') + '</div>' +
        S.memberPromptHTML(t).replace('class="member-prompt"', 'class="member-prompt" id="co-member-prompt" style="margin-left:0;margin-right:0"') +
        (!acct ? '<p class="ship-note" style="margin-top:8px"><a href="checkout.html" id="guest-continue" style="text-decoration:underline">Continue as guest</a></p>' : '') +
        (t.blocked ? '<p class="cline-problem">Some items are out of stock or over the available quantity. Please fix them in your <a href="cart.html" style="text-decoration:underline">cart</a> before continuing.</p>' : '') +
        '<div class="co-actions"><a class="btn btn-outline" href="cart.html">Back to Cart</a><button type="button" class="btn btn-ink" id="to-2"' + (t.blocked ? ' disabled' : '') + '>Continue to Shipping</button></div>' +
        '</div>' + sidePanel(t) + '</div>';
      S.bindLineControls(root, safeRender);
      var gc = document.getElementById('guest-continue');
      if (gc) gc.addEventListener('click', function (e) { e.preventDefault(); if (!t.blocked) { step = 2; render(); } });
      document.getElementById('to-2').addEventListener('click', function () { if (!S.Cart.totals().blocked) { step = 2; render(); } });
    }

    /* Step 2: Shipping & Buyer Info */
    function field(id, label, type, val, attrs) {
      return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + S.esc(val || '') + '" ' + (attrs || '') + '><span class="err-text" data-err-for="' + id + '"></span></div>';
    }
    function renderInfo(t) {
      var acct = S.Auth.current();
      if (acct && !info.email) { info.email = acct.email; info.name = info.name || acct.name; if (acct.account_type === 'business') { info.buyer_type = 'business'; info.business_name = info.business_name || acct.business_name; } }
      root.innerHTML = '<div class="co-layout"><div class="co-step"><h2>Shipping &amp; buyer info</h2>' +
        '<form id="info-form" novalidate>' +
        '<div class="field"><span class="lbl">I am ordering as</span><div class="toggle" role="radiogroup" aria-label="Buyer type">' +
          '<label><span><input type="radio" name="buyer_type" value="retail"' + (info.buyer_type !== 'business' ? ' checked' : '') + '> <strong>Retail customer</strong></span><small>Buying for yourself, your family, or someone you care for.</small></label>' +
          '<label><span><input type="radio" name="buyer_type" value="business"' + (info.buyer_type === 'business' ? ' checked' : '') + '> <strong>Pharmacy, clinic or business</strong></span><small>Ordering for a pharmacy, clinic, med-spa, or care facility.</small></label>' +
        '</div></div>' +
        field('f-name', 'Full name', 'text', info.name, 'autocomplete="name" required') +
        '<div id="biz-fields"' + (info.buyer_type === 'business' ? '' : ' hidden') + '>' +
          field('f-biz', 'Business name', 'text', info.business_name, 'autocomplete="organization"') +
          field('f-po', 'Purchase order (PO) number <span class="muted">(optional)</span>', 'text', info.po_number, '') +
        '</div>' +
        field('f-email', 'Email address', 'email', info.email, 'autocomplete="email" inputmode="email" required') +
        field('f-addr1', 'Street address', 'text', info.address1, 'autocomplete="address-line1" required') +
        field('f-addr2', 'Apartment, suite, etc. <span class="muted">(optional)</span>', 'text', info.address2, 'autocomplete="address-line2"') +
        '<div class="row3">' + field('f-city', 'City', 'text', info.city, 'autocomplete="address-level2" required') +
          '<div class="field"><label for="f-state">State</label><select id="f-state" autocomplete="address-level1"><option value="">Select</option>' + STATES.map(function (s) { return '<option' + (info.state === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><span class="err-text" data-err-for="f-state"></span></div>' +
          field('f-zip', 'ZIP code', 'text', info.zip, 'autocomplete="postal-code" inputmode="numeric" required') + '</div>' +
        field('f-phone', 'Phone for delivery updates <span class="muted">(optional)</span>', 'tel', info.phone, 'autocomplete="tel"') +
        '<p class="ship-note">We currently ship within the United States. <a href="policies.html#shipping" style="text-decoration:underline">Shipping policy</a></p>' +
        '<div class="co-actions"><button type="button" class="btn btn-outline" id="back-1">Back</button><button type="submit" class="btn btn-ink">Continue to Payment</button></div>' +
        '</form></div>' + sidePanel(t) + '</div>';

      root.querySelectorAll('input[name="buyer_type"]').forEach(function (r) {
        r.addEventListener('change', function () { info.buyer_type = r.value; document.getElementById('biz-fields').hidden = r.value !== 'business'; });
      });
      document.getElementById('back-1').addEventListener('click', function () { saveInfo(); step = 1; render(); });
      document.getElementById('info-form').addEventListener('submit', function (e) {
        e.preventDefault();
        saveInfo();
        var errs = {};
        if (!info.name) errs['f-name'] = 'Please enter your name.';
        if (info.buyer_type === 'business' && !info.business_name) errs['f-biz'] = 'Please enter your business name.';
        if (!S.validEmail(info.email)) errs['f-email'] = 'Please enter a valid email address.';
        if (!info.address1) errs['f-addr1'] = 'Please enter your street address.';
        if (!info.city) errs['f-city'] = 'Please enter your city.';
        if (!info.state) errs['f-state'] = 'Please choose your state.';
        if (!/^\d{5}(-\d{4})?$/.test(info.zip)) errs['f-zip'] = 'Please enter a 5-digit ZIP code.';
        root.querySelectorAll('.err-text').forEach(function (s) { s.textContent = ''; });
        root.querySelectorAll('input,select').forEach(function (i) { i.classList.remove('invalid'); });
        var keys = Object.keys(errs);
        if (keys.length) {
          keys.forEach(function (k) { var el = document.getElementById(k); el.classList.add('invalid'); var s = root.querySelector('[data-err-for="' + k + '"]'); if (s) s.textContent = errs[k]; });
          document.getElementById(keys[0]).focus();
          return;
        }
        step = 3; render();
      });
    }
    function saveInfo() {
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var bt = root.querySelector('input[name="buyer_type"]:checked');
      info.buyer_type = bt ? bt.value : info.buyer_type;
      info.name = g('f-name'); info.business_name = g('f-biz'); info.po_number = g('f-po'); info.email = g('f-email');
      info.address1 = g('f-addr1'); info.address2 = g('f-addr2'); info.city = g('f-city'); info.state = g('f-state'); info.zip = g('f-zip'); info.phone = g('f-phone');
      S.ssSet('saluenta_checkout_v1', info);
    }

    /* Step 3: Payment */
    function renderPayment(t) {
      var pay = S.config().payments || {};
      var stripeLive = !!(pay.stripe_enabled && pay.stripe_publishable_key);
      var biz = info.buyer_type === 'business';
      var defaultMethod = biz || !stripeLive ? 'po' : 'card';
      root.innerHTML = '<div class="co-layout"><div class="co-step"><h2>Payment</h2>' +
        '<div class="notice">Shipping to ' + S.esc(info.name) + ', ' + S.esc(info.address1) + ', ' + S.esc(info.city) + ', ' + S.esc(info.state) + ' ' + S.esc(info.zip) + '. <button type="button" class="link-btn" id="edit-info">Edit</button></div>' +
        '<div class="pay-option' + (defaultMethod === 'card' ? ' selected' : '') + '" id="pay-card">' +
          '<label><input type="radio" name="pay" value="card"' + (defaultMethod === 'card' ? ' checked' : '') + (stripeLive ? '' : ' disabled') + '> <strong>Pay by card</strong></label>' +
          '<div class="stripe-slot" id="stripe-payment-element" data-stripe-ready="' + (stripeLive ? 'true' : 'false') + '">' +
            '<strong>Secure card payment with Stripe</strong>' +
            (stripeLive ? '<div id="payment-element"></div>' : S.esc(pay.stripe_note || 'Card payments open soon.') + ' Card, Apple Pay, and Google Pay will appear here.') +
            (stripeLive ? '' : '<div class="stripe-fields" aria-hidden="true"><span></span><span></span></div>') +
          '</div>' +
        '</div>' +
        '<div class="pay-option' + (defaultMethod === 'po' ? ' selected' : '') + '" id="pay-po">' +
          '<label><input type="radio" name="pay" value="po"' + (defaultMethod === 'po' ? ' checked' : '') + '> <strong>' + (biz ? 'Submit Wholesale / PO Invoice Request' : 'Request an Invoice') + '</strong></label>' +
          '<p style="margin-top:6px">' + (biz ? 'For pharmacies, clinics, and businesses. Our billing team reviews your request and emails an invoice from billing@saluenta.com. Nothing is charged now.' : 'We will email you an invoice with payment details. Nothing is charged now.') + '</p>' +
          '<div class="field"><label for="po-notes">Notes for our team <span class="muted">(optional)</span></label><textarea id="po-notes" rows="3" style="min-height:80px"></textarea></div>' +
        '</div>' +
        (t.blocked ? '<p class="cline-problem">Some items are out of stock. Please fix your <a href="cart.html" style="text-decoration:underline">cart</a>.</p>' : '') +
        '<div class="co-actions"><button type="button" class="btn btn-outline" id="back-2">Back</button>' +
          '<button type="button" class="btn btn-ink" id="place-order"' + (t.blocked ? ' disabled' : '') + '>' + (defaultMethod === 'po' ? (biz ? 'Submit Invoice Request' : 'Submit Order Request') : 'Pay ' + S.money(t.total)) + '</button></div>' +
        '<p class="ship-note">By placing your order, you agree to our <a href="policies.html#terms" style="text-decoration:underline">Terms</a>, <a href="policies.html#returns" style="text-decoration:underline">Return &amp; Refund Policy</a>, and <a href="policies.html#privacy" style="text-decoration:underline">Privacy Policy</a>.</p>' +
        '<p class="disclaimer" id="checkout-disclaimer">' + DISCLAIMER + '</p>' +
        '</div>' + sidePanel(t) + '</div>';

      root.querySelectorAll('input[name="pay"]').forEach(function (r) {
        r.addEventListener('change', function () {
          document.getElementById('pay-card').classList.toggle('selected', r.value === 'card');
          document.getElementById('pay-po').classList.toggle('selected', r.value === 'po');
        });
      });
      document.getElementById('edit-info').addEventListener('click', function () { step = 2; render(); });
      document.getElementById('back-2').addEventListener('click', function () { step = 2; render(); });
      document.getElementById('place-order').addEventListener('click', function () {
        var tt = S.Cart.totals();
        if (tt.blocked || tt.empty) { step = 1; render(); return; }
        var sel = root.querySelector('input[name="pay"]:checked');
        var method = sel ? sel.value : 'po';
        if (method === 'card' && !stripeLive) method = 'po';
        placeOrder(tt, method, (document.getElementById('po-notes') || {}).value || '');
      });
    }

    function placeOrder(t, method, notes) {
      var acct = S.Auth.current();
      var order = {
        id: S.Orders.newId(),
        created_at: new Date().toISOString(),
        status_stage: 1,
        status_note: method === 'po' ? 'Invoice request received. Waiting for payment verification.' : 'Payment received.',
        payment_method: method === 'po' ? 'invoice_request' : 'stripe_card',
        buyer_type: info.buyer_type,
        member: !!acct,
        account_type: acct ? acct.account_type : 'guest',
        customer: { name: info.name, email: info.email, business_name: info.business_name, po_number: info.po_number, phone: info.phone },
        shipping_address: { address1: info.address1, address2: info.address2, city: info.city, state: info.state, zip: info.zip, country: 'US' },
        items: t.lines.filter(function (l) { return !l.missing; }).map(function (l) { return { slug: l.slug, sku: l.product.sku, name: l.product.name, qty: l.qty, unit_price: l.unit, price_label: l.label, line_total: l.line_total }; }),
        subtotal: t.subtotal, shipping: t.shipping, total: t.total, member_savings: t.member ? t.savings : 0,
        notes: notes, preview: true
      };
      // Phase 2: POST order to Cloudflare Worker -> Stripe PaymentIntent / invoice routing (see ARCHITECTURE.md).
      S.Orders.save(order);
      S.Cart.clear();
      placed = order;
      step = 4;
      render();
    }

    /* Step 4: Confirmation */
    function renderConfirm() {
      var o = placed;
      var biz = o.buyer_type === 'business';
      var mailBody = 'Order request ' + o.id + '\n' + o.items.map(function (i) { return i.qty + ' x ' + i.name + ' (' + i.sku + ')'; }).join('\n') + '\nTotal: ' + S.money(o.total);
      root.innerHTML = '<div class="confirm" style="margin-top:26px" id="confirmation">' +
        '<h2 style="font-size:1.8rem">' + (o.payment_method === 'invoice_request' ? 'Thank you. We received your ' + (biz ? 'invoice' : 'order') + ' request.' : 'Thank you for your order.') + '</h2>' +
        '<p style="margin-top:10px">Your order number is</p><p class="order-id" id="order-id">' + S.esc(o.id) + '</p>' +
        (o.member && o.member_savings > 0.004 ? '<p class="notice">You saved ' + S.money(o.member_savings) + ' with member pricing.</p>' : '') +
        '<div class="mini-lines" style="margin-top:14px">' + o.items.map(function (i) { return '<div class="mini-line"><span>' + i.qty + ' &times; ' + S.esc(i.name) + ' <span class="muted">(' + S.esc(i.price_label) + ')</span></span><span>' + S.money(i.line_total) + '</span></div>'; }).join('') +
          '<div class="mini-line"><span>Shipping</span><span>' + (o.shipping ? S.money(o.shipping) : 'Free') + '</span></div>' +
          '<div class="mini-line"><strong>Total</strong><strong>' + S.money(o.total) + '</strong></div></div>' +
        '<h3 style="margin-top:20px;font-weight:600">What happens next</h3>' +
        '<ul class="next-steps">' +
          (o.payment_method === 'invoice_request' ? '<li>Our billing team reviews your request and emails an invoice' + (biz ? ' from <a href="mailto:billing@saluenta.com" style="text-decoration:underline">billing@saluenta.com</a>' : '') + ' to ' + S.esc(o.customer.email) + '.</li>' : '<li>Your payment is confirmed.</li>') +
          '<li>Once payment is verified, your order is sent to fulfillment and ships from the U.S. in 1&ndash;2 business days.</li>' +
          '<li>We email your carrier and tracking number when it ships. You can also check progress on the tracking page.</li>' +
        '</ul>' +
        '<div class="co-actions"><a class="btn btn-ink" href="track.html?order=' + encodeURIComponent(o.id) + '&email=' + encodeURIComponent(o.customer.email) + '">Track This Order</a>' +
          '<a class="btn btn-outline" id="email-request" href="mailto:' + (biz ? 'billing@saluenta.com' : 'sales@saluenta.com') + '?subject=' + encodeURIComponent('Order Request ' + o.id) + '&body=' + encodeURIComponent(mailBody) + '">Email This Request to Our Team</a>' +
          '<a class="btn btn-outline" href="shop.html">Keep Shopping</a></div>' +
        '<p class="ship-note">Questions? Email <a href="mailto:support@saluenta.com" style="text-decoration:underline">support@saluenta.com</a>. Preview note: this request is saved in this browser for testing. Online sending to our team opens with the Phase 2 backend.</p>' +
      '</div>';
      window.scrollTo(0, 0);
    }

    document.addEventListener('saluenta:auth', function () { if (step < 4) safeRender(); });
    render();
  });
})();
