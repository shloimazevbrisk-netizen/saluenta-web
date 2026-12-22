(function () {
  var S = window.Saluenta;
  S.ready(function () {
    var root = document.getElementById('pdp-root');
    var slug = new URLSearchParams(location.search).get('slug') || '';
    var p = S.getProduct(slug);
    if (!p) {
      root.innerHTML = '<h1>Product not found</h1><p class="page-sub">Sorry, we could not find that product. <a href="shop.html" style="text-decoration:underline">See all products</a>.</p>';
      return;
    }
    document.title = p.name + ' | Saluenta';
    var qty = 1;
    var shareUrl = location.origin + location.pathname.replace(/[^/]*$/, '') + 'product.html?slug=' + encodeURIComponent(p.slug);
    if (location.protocol === 'file:') shareUrl = 'https://saluenta.com/product.html?slug=' + encodeURIComponent(p.slug);

    function render() {
      var ok = S.inStock(p);
      var cap = S.maxQty(p);
      if (qty > cap && cap > 0) qty = cap;
      var member = S.Auth.isMember();
      var unit = S.unitPrice(p, qty, member);
      var gallery = p.gallery && p.gallery.length ? p.gallery : [p.image];
      root.innerHTML =
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="shop.html">Shop</a> / <a href="shop.html?category=' + encodeURIComponent(p.category) + '">' + S.esc(p.category) + '</a></nav>' +
        '<div class="pdp">' +
          '<div>' +
            '<figure class="pdp-main"><img id="pdp-img" src="' + S.esc(gallery[0]) + '" alt="' + S.esc(p.image_alt) + '" width="1152" height="864"></figure>' +
            (gallery.length > 1 ? '<div class="thumbs">' + gallery.map(function (g, i) { return '<button type="button" class="thumb" data-src="' + S.esc(g) + '" aria-current="' + (i === 0) + '" aria-label="View image ' + (i + 1) + '"><img src="' + S.esc(g) + '" alt="" loading="lazy"></button>'; }).join('') + '</div>' : '') +
          '</div>' +
          '<div class="pdp-info">' +
            '<span class="pcard-cat">' + S.esc(p.category) + '</span>' +
            '<h1>' + S.esc(p.name) + '</h1>' +
            '<p class="pdp-short">' + S.esc(p.short_description) + '</p>' +
            '<div class="pdp-meta"><span>SKU: ' + S.esc(String(p.sku || '').replace(/-/g, ' ')) + '</span>' + S.stockHTML(p) + '</div>' +
            '<div class="pdp-buy">' +
              '<div id="price-box" class="price-compare-lg">' + S.priceCompareHTML(p, qty) + '</div>' +
              (ok ?
                '<div class="qty-row"><label for="pdp-qty">Quantity</label>' +
                  '<div class="qty"><button type="button" class="qty-btn" id="q-minus" aria-label="Decrease quantity">&minus;</button>' +
                  '<input class="qty-input" id="pdp-qty" type="number" inputmode="numeric" min="1" max="' + cap + '" value="' + qty + '">' +
                  '<button type="button" class="qty-btn" id="q-plus" aria-label="Increase quantity">+</button></div>' +
                  '<span class="muted" style="font-size:.9rem">Up to ' + cap + ' per order</span></div>' +
                '<div class="live-sub" id="live-sub"></div>' +
                '<button type="button" class="btn btn-ink btn-block" id="pdp-add">Add to Cart</button>'
              :
                (S.isWaitlist()
                  ? '<a class="btn btn-ink btn-block" id="pdp-waitlist" href="' + S.waitlistSignupURL(p) + '">Join the Restock Waitlist</a>' +
                    '<p class="waitlist-note">' + S.esc(S.waitlistNote) + '</p>'
                  : '<button type="button" class="btn btn-ink btn-block" id="pdp-add" disabled aria-disabled="true">Out of Stock</button>') +
                '<a class="btn btn-outline btn-block" href="mailto:sales@saluenta.com?subject=' + encodeURIComponent((S.isWaitlist() ? 'Wholesale Pricing: ' : 'Restock Question: ') + p.name) + '">' + (S.isWaitlist() ? 'Request Wholesale Pricing' : 'Ask About Restock') + '</a>'
              ) +
              '<p class="pdp-msg" id="pdp-msg" role="status" aria-live="polite"></p>' +
              (S.config().prelaunch_pricing ? '<span class="prelaunch">' + S.esc(S.config().prelaunch_note) + '</span>' : '') +
            '</div>' +
            '<div class="share-row"><span class="share-url" id="share-url">' + S.esc(shareUrl) + '</span><button type="button" class="btn btn-outline btn-sm" id="copy-link">Copy Product Link</button></div>' +
            '<p class="ship-note">' + S.esc(p.shipping_note) + '</p>' +
          '</div>' +
        '</div>' +
        '<section class="pdp-section"><h2>About this product</h2><p class="bio" id="pdp-bio">' + S.esc(p.full_bio) + '</p></section>' +
        '<section class="pdp-section"><h2>Key specifications</h2><table class="specs" id="pdp-specs"><tbody>' +
          (p.specs || []).map(function (s) { return '<tr><th scope="row">' + S.esc(s.label) + '</th><td>' + S.esc(s.value) + '</td></tr>'; }).join('') +
        '</tbody></table></section>' +
        '<section class="pdp-section"><h2>Pricing by quantity</h2>' + S.tiersTableHTML(p) +
          '<p class="ship-note">Member prices (10% off) apply when you are signed in to a free Saluenta Member account. Creating a member account also subscribes you to Saluenta email updates and restock alerts, and you can unsubscribe anytime. Wholesale tiers are for pharmacy and business accounts.</p></section>';

      root.querySelectorAll('.thumb').forEach(function (t) {
        t.addEventListener('click', function () {
          document.getElementById('pdp-img').src = t.getAttribute('data-src');
          root.querySelectorAll('.thumb').forEach(function (x) { x.setAttribute('aria-current', 'false'); });
          t.setAttribute('aria-current', 'true');
        });
      });
      document.getElementById('copy-link').addEventListener('click', function () {
        var btn = this;
        function done() { btn.textContent = 'Link Copied'; S.toast('Product link copied.'); setTimeout(function () { btn.textContent = 'Copy Product Link'; }, 2000); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(shareUrl).then(done, fallback); else fallback();
        function fallback() {
          var ta = document.createElement('textarea'); ta.value = shareUrl; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { S.toast('Copy this link: ' + shareUrl); }
          document.body.removeChild(ta);
        }
      });
      if (!ok) return;
      updateLive();
      var input = document.getElementById('pdp-qty');
      var msg = document.getElementById('pdp-msg');
      function setQty(v, typed) {
        v = parseInt(v, 10);
        msg.textContent = ''; msg.className = 'pdp-msg';
        if (isNaN(v) || v < 1) v = 1;
        if (v > cap) { v = cap; msg.textContent = 'Only ' + cap + ' available.'; msg.className = 'pdp-msg err'; }
        qty = v; input.value = v;
        document.getElementById('price-box').innerHTML = S.priceCompareHTML(p, qty);
        updateLive();
      }
      document.getElementById('q-minus').addEventListener('click', function () { setQty(qty - 1); });
      document.getElementById('q-plus').addEventListener('click', function () { setQty(qty + 1); });
      input.addEventListener('change', function () { setQty(input.value, true); });
      input.addEventListener('input', function () { var v = parseInt(input.value, 10); if (!isNaN(v) && v >= 1) setQty(v, true); });
      document.getElementById('pdp-add').addEventListener('click', function () {
        var r = S.Cart.add(p.slug, qty);
        msg.textContent = r.ok ? 'Added ' + qty + ' to your cart.' : r.message;
        msg.className = 'pdp-msg ' + (r.ok ? 'ok' : 'err');
        if (r.ok) S.openDrawer();
      });
    }
    function updateLive() {
      var member = S.Auth.isMember();
      var unit = S.unitPrice(p, qty, member);
      var el = document.getElementById('live-sub');
      if (!el) return;
      var label = member ? (S.isBusiness() && S.tierFor(p, qty).id !== 'retail' ? S.tierFor(p, qty).label : 'Member Price') : 'Guest Price';
      el.innerHTML = '<span class="tier-badge' + (member ? ' tier-member' : '') + (label.indexOf('Wholesale') === 0 ? ' tier-wholesale' : '') + '" id="live-tier">' + S.esc(label) + '</span> ' +
        S.money(unit) + ' &times; ' + qty + ' = <strong id="live-total">' + S.money(unit * qty) + '</strong>';
    }
    document.addEventListener('saluenta:auth', render);
    render();
  });
})();
