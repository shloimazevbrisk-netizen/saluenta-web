(function () {
  var S = window.Saluenta;
  S.ready(function () {
    var root = document.getElementById('account-root');
    var params = new URLSearchParams(location.search);
    var nextRaw = params.get('next') || '';
    var next = /^[a-z0-9_\-]+\.html(\?[\w\-=&%.]*)?$/i.test(nextRaw) ? nextRaw : '';
    var mode = params.get('mode') === 'create' ? 'create' : 'signin';
    var type = params.get('type') === 'business' ? 'business' : 'personal';

    function render() {
      var a = S.Auth.current();
      if (a) return renderDashboard(a);
      root.innerHTML =
        '<h1>' + (mode === 'create' ? 'Create your free Saluenta account' : 'Sign in to Saluenta') + '</h1>' +
        '<p class="page-sub">' + (mode === 'create' ? 'Get 10% off member pricing instead of guest prices, and keep your orders and shipping details in one place. Creating a free Saluenta Member account also subscribes you to Saluenta email updates and restock alerts. You can unsubscribe anytime.' : 'Sign in to see your member prices and orders.') + '</p>' +
        '<div class="acct-grid">' +
          (mode === 'create' ? signupHTML() : signinHTML()) +
          '<aside class="acct-card"><span class="pcard-cat">Saluenta accounts</span><h2>A free account. Lower prices every time you order.</h2>' +
            '<ul class="perks">' +
              '<li><strong>10% off member pricing on every order.</strong> Signed in members pay 10% less than guests on the same products. Your member price shows on every product page and in your cart.</li>' +
              '<li><strong>Email updates and restock alerts.</strong> Members hear about new supplies, restocks, and offers by email. You can unsubscribe anytime.</li>' +
              '<li><strong>Faster reorders.</strong> Your order history and saved shipping details are kept in your account, so restocking takes a few clicks.</li>' +
              '<li><strong>Wholesale pricing for pharmacies and clinics.</strong> Business accounts can see tiered volume pricing and order in larger quantities.</li>' +
              '<li><strong>A real person to help.</strong> Questions about an order go to our support team, and pharmacies and clinics can reach our sales team directly at <a href="mailto:sales@saluenta.com" style="text-decoration:underline">sales@saluenta.com</a>.</li>' +
            '</ul>' +
            '<p style="margin-top:16px"><a href="account.html?mode=create&type=business' + (next ? '&next=' + encodeURIComponent(next) : '') + '" style="text-decoration:underline">Pharmacies &amp; clinics: open a business account &rarr;</a></p>' +
          '</aside>' +
        '</div>';
      if (mode === 'create') bindSignup(); else bindSignin();
    }

    function signinHTML() {
      return '<div class="acct-card"><h2>Sign In</h2>' +
        '<form id="signin-form" novalidate>' +
          '<div class="field"><label for="si-email">Email address</label><input id="si-email" type="email" autocomplete="email" inputmode="email"></div>' +
          '<div class="field"><label for="si-pass">Password</label><input id="si-pass" type="password" autocomplete="current-password"></div>' +
          '<button class="btn btn-ink btn-block" type="submit">Sign In</button>' +
          '<p class="form-msg" id="si-msg" role="status" aria-live="polite"></p>' +
        '</form>' +
        '<p style="margin-top:8px">New to Saluenta? <a href="account.html?mode=create' + (next ? '&next=' + encodeURIComponent(next) : '') + '" id="go-create" style="text-decoration:underline">Create a free account</a></p>' +
        '<p style="margin-top:6px"><a href="' + (next || 'shop.html') + '" style="text-decoration:underline">Continue as guest</a></p>' +
        '<p class="demo-note">Your account is saved in this browser for now. Secure account sign in across devices is coming soon.</p>' +
      '</div>';
    }
    function bindSignin() {
      document.getElementById('signin-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = document.getElementById('si-msg');
        S.Auth.signIn(document.getElementById('si-email').value, document.getElementById('si-pass').value).then(function () {
          if (next) location.href = next; else render();
        }, function (err) { msg.textContent = err.message; msg.className = 'form-msg err'; });
      });
    }

    function signupHTML() {
      var biz = type === 'business';
      return '<div class="acct-card"><h2>Create Account</h2>' +
        '<form id="signup-acct-form" novalidate>' +
          '<div class="field"><span class="lbl">I am shopping as&hellip;</span><div class="toggle" role="radiogroup" aria-label="Account type">' +
            '<label><span><input type="radio" name="acct_type" value="personal"' + (!biz ? ' checked' : '') + '> <strong>Personal / Retail Buyer</strong></span><small>For yourself, your family, or someone you care for.</small></label>' +
            '<label><span><input type="radio" name="acct_type" value="business"' + (biz ? ' checked' : '') + '> <strong>Pharmacy, Clinic or Care Facility</strong></span><small>For independent pharmacies, clinics, med spas, and care facilities. Unlocks business pricing.</small></label>' +
          '</div></div>' +
          '<div id="biz-only"' + (biz ? '' : ' hidden') + '>' +
            '<div class="field"><label for="su-biz">Business name</label><input id="su-biz" type="text" autocomplete="organization"></div>' +
            '<div class="field"><label for="su-biztype">Business type</label><select id="su-biztype"><option value="">Select</option><option>Independent pharmacy</option><option>GLP 1 or weight loss clinic</option><option>Med spa</option><option>Endocrinology or medical practice</option><option>Care facility</option><option>Other</option></select></div>' +
          '</div>' +
          '<div class="row2"><div class="field"><label for="su-first"><span id="lbl-first">' + (biz ? 'Contact first name' : 'First name') + '</span></label><input id="su-first" type="text" autocomplete="given-name"></div>' +
          '<div class="field"><label for="su-last"><span id="lbl-last">' + (biz ? 'Contact last name' : 'Last name') + '</span></label><input id="su-last" type="text" autocomplete="family-name"></div></div>' +
          '<div class="field" id="role-field"' + (biz ? '' : ' hidden') + '><label for="su-role">Your role <span class="muted">(optional)</span></label><input id="su-role" type="text" autocomplete="organization-title"></div>' +
          '<div class="field"><label for="su-email"><span id="lbl-email">' + (biz ? 'Business email address' : 'Email address') + '</span></label><input id="su-email" type="email" autocomplete="email" inputmode="email"></div>' +
          '<div class="field"><label for="su-pass">Password</label><input id="su-pass" type="password" autocomplete="new-password"><span class="demo-note">At least 8 characters.</span></div>' +
          '<p class="demo-note" id="member-email-note">Creating a free Saluenta Member account subscribes you to Saluenta email updates and restock alerts, and unlocks 10% off member pricing. You can unsubscribe anytime by replying to any email from us.</p>' +
          '<div class="field" id="opt-biz"' + (biz ? '' : ' hidden') + '><label><input type="checkbox" id="su-resale"> I have a resale or tax exempt certificate I can share.</label><span class="demo-note">Business accounts are reviewed by our sales team before wholesale pricing is turned on. Member pricing applies right away.</span></div>' +
          '<button class="btn btn-ink btn-block" type="submit" id="su-btn">' + (biz ? 'Create business account' : 'Create free account') + '</button>' +
          '<p class="form-msg" id="su-msg" role="status" aria-live="polite"></p>' +
        '</form>' +
        '<ul class="demo-note" style="display:grid;gap:3px;margin-top:8px"><li>Free to join. No membership fee.</li><li>We use your email for your account and orders. We never sell your information.</li><li>Secure checkout with Stripe.</li><li>By creating an account, you agree to our <a href="policies.html#terms" style="text-decoration:underline">Terms</a> and <a href="policies.html#privacy" style="text-decoration:underline">Privacy Policy</a>.</li></ul>' +
        '<p style="margin-top:12px">Already have an account? <a href="account.html' + (next ? '?next=' + encodeURIComponent(next) : '') + '" style="text-decoration:underline">Sign in</a></p>' +
        '<p style="margin-top:6px">Prefer not to create an account? <a href="' + (next || 'shop.html') + '" style="text-decoration:underline">Continue as guest</a></p>' +
        '<p class="demo-note">Your account is saved in this browser for now. Secure account sign in across devices is coming soon.</p>' +
      '</div>';
    }
    function bindSignup() {
      root.querySelectorAll('input[name="acct_type"]').forEach(function (r) {
        r.addEventListener('change', function () {
          type = r.value;
          var biz = type === 'business';
          document.getElementById('biz-only').hidden = !biz;
          document.getElementById('role-field').hidden = !biz;
          document.getElementById('opt-biz').hidden = !biz;
          document.getElementById('opt-personal').hidden = biz;
          document.getElementById('lbl-first').textContent = biz ? 'Contact first name' : 'First name';
          document.getElementById('lbl-last').textContent = biz ? 'Contact last name' : 'Last name';
          document.getElementById('lbl-email').textContent = biz ? 'Business email address' : 'Email address';
          document.getElementById('su-btn').textContent = biz ? 'Create business account' : 'Create free account';
        });
      });
      document.getElementById('signup-acct-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = document.getElementById('su-msg');
        var first = document.getElementById('su-first').value.trim();
        var last = document.getElementById('su-last').value.trim();
        var biz = type === 'business';
        if (!first) { msg.textContent = 'Please fill in ' + (biz ? 'contact first name' : 'first name') + '.'; msg.className = 'form-msg err'; return; }
        S.Auth.create({
          email: document.getElementById('su-email').value, password: document.getElementById('su-pass').value,
          name: (first + ' ' + last).trim(), account_type: biz ? 'business' : 'personal',
          business_name: biz ? document.getElementById('su-biz').value : '', business_type: biz ? document.getElementById('su-biztype').value : '',
          role: biz ? document.getElementById('su-role').value : '', marketing_opt_in: true,
          resale_cert: biz && document.getElementById('su-resale').checked
        }).then(function () {
          try { sessionStorage.setItem('saluenta_welcome', '1'); } catch (x) {}
          if (next) location.href = next; else render();
        }, function (err) { msg.textContent = err.message; msg.className = 'form-msg err'; });
      });
    }

    function renderDashboard(a) {
      var welcome = false;
      try { welcome = sessionStorage.getItem('saluenta_welcome') === '1'; sessionStorage.removeItem('saluenta_welcome'); } catch (x) {}
      var biz = a.account_type === 'business';
      var orders = S.Orders.all();
      var mine = Object.keys(orders).map(function (k) { return orders[k]; }).filter(function (o) { return o.customer && o.customer.email && o.customer.email.toLowerCase() === a.email; });
      root.innerHTML = '<h1>Your Account</h1>' +
        (welcome ? '<div class="notice" id="welcome"><strong>Welcome to Saluenta.</strong> ' + (biz ? 'Your business account is ready, and member pricing is now on across the store. Our sales team will review your business details and turn on wholesale pricing. If you have questions, email <a href="mailto:sales@saluenta.com" style="text-decoration:underline">sales@saluenta.com</a>.' : 'Your free account is ready, and member pricing is now on across the store.') + '</div>' : '') +
        '<div class="acct-grid"><div class="acct-card"><h2>' + S.esc(a.name) + '</h2><p class="muted">' + S.esc(a.email) + '</p>' +
          '<p style="margin-top:8px">Account type: <strong>' + (biz ? 'Pharmacy / Business' + (a.business_name ? ' &middot; ' + S.esc(a.business_name) : '') : 'Personal / Retail') + '</strong></p>' +
          '<p style="margin-top:6px" id="pricing-status">Member pricing is on for your account.' + (biz ? (S.isBusiness() ? ' Wholesale tier pricing is on for bulk quantities.' : ' Wholesale pricing turns on after our sales team reviews your business details.') : '') + '</p>' +
          '<div class="co-actions"><a class="btn btn-ink" href="shop.html">Shop with member prices</a><button type="button" class="btn btn-outline" id="signout">Sign Out</button></div>' +
        '</div>' +
        '<div class="acct-card"><h2>Your Orders</h2>' + (mine.length ? '<div class="mini-lines">' + mine.map(function (o) { return '<div class="mini-line"><a href="track.html?order=' + encodeURIComponent(o.id) + '&email=' + encodeURIComponent(a.email) + '" style="text-decoration:underline">' + S.esc(String(o.id).replace(/-/g, ' ')) + '</a><span>' + S.money(o.total) + '</span></div>'; }).join('') + '</div>' : '<p class="muted" style="margin-top:8px">No orders yet.</p>') +
          (biz ? '' : '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--rule)"><span class="pcard-cat">For pharmacies, clinics &amp; care facilities</span><p style="margin-top:6px">Buying for a pharmacy, clinic, or care facility? Email <a href="mailto:sales@saluenta.com?subject=Business%20Account" style="text-decoration:underline">sales@saluenta.com</a> to upgrade to a business account with wholesale pricing.</p></div>') +
        '</div></div>';
      document.getElementById('signout').addEventListener('click', function () { S.Auth.signOut(); render(); });
    }

    document.addEventListener('saluenta:auth', function () { /* re-render handled inline */ });
    render();
  });
})();
