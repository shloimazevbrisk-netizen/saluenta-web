(function () {
  var S = window.Saluenta;
  S.ready(function () {
    var root = document.getElementById('cart-root');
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
      var t = S.Cart.totals();
      if (t.empty) {
        root.innerHTML = '<div style="margin-top:24px"><p class="empty-note">Your cart is empty.</p><a class="btn btn-ink btn-sm" href="shop.html">Shop products</a></div>';
        return;
      }
      root.innerHTML = '<div class="cart-layout">' +
        '<div class="lines" id="cart-lines">' + t.lines.map(function (l) { return S.lineHTML(l); }).join('') + S.memberPromptHTML(t, { guestLink: true }) + '</div>' +
        '<aside class="panel"><h2>Order Summary</h2>' + S.summaryHTML(t) +
          (t.blocked ? '<p class="cline-problem">Please fix or remove the items marked above before checkout.</p>' : '') +
          '<a class="btn btn-ink btn-block' + (t.blocked ? ' is-disabled' : '') + '" id="go-checkout" href="checkout.html"' + (t.blocked ? ' aria-disabled="true"' : '') + '>Proceed to Checkout</a>' +
          '<a class="btn btn-outline btn-block" href="shop.html">Keep Shopping</a>' +
          '<p class="ship-note">Retail shipping is $5.95, free on orders over $75. Wholesale orders ship for $12.95. <a href="policies.html#shipping" style="text-decoration:underline">Shipping policy</a></p>' +
        '</aside></div>';
      S.bindLineControls(root, safeRender);
    }
    document.addEventListener('saluenta:cart', safeRender);
    document.addEventListener('saluenta:auth', safeRender);
    render();
  });
})();
