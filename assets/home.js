(function () {
  var S = window.Saluenta;
  S.ready(function () {
    var grid = document.getElementById('home-grid');
    if (!grid) return;
    function render() {
      grid.innerHTML = S.products().map(function (p) {
        var url = 'product.html?slug=' + encodeURIComponent(p.slug);
        var ok = S.inStock(p);
        return '<article class="pcard" data-slug="' + S.esc(p.slug) + '">' +
          '<a class="pcard-img" href="' + url + '" tabindex="-1" aria-hidden="true"><img src="' + S.esc(p.image) + '" alt="' + S.esc(p.image_alt) + '" loading="lazy" width="800" height="600"></a>' +
          '<div class="pcard-body"><span class="pcard-cat">' + S.esc(p.category) + '</span>' +
          '<a class="pcard-name" href="' + url + '">' + S.esc(p.name) + '</a>' +
          '<p class="pcard-desc">' + S.esc(p.short_description) + '</p>' +
          S.priceCompareHTML(p, 1) +
          '<div>' + S.stockHTML(p) + '</div>' +
          '<div class="pcard-actions">' +
            (ok ? '<button type="button" class="btn btn-ink btn-sm" data-add="' + S.esc(p.slug) + '">Add to Cart</button>' : (S.isWaitlist() ? '<a class="btn btn-ink btn-sm" href="' + S.waitlistSignupURL(p) + '">Join the Restock Waitlist</a>' : '<button type="button" class="btn btn-ink btn-sm" disabled aria-disabled="true">Out of Stock</button>')) +
            '<a class="btn btn-outline btn-sm" href="' + url + '">Details</a>' +
          '</div>' +
          (!ok && S.isWaitlist() ? '<p class="waitlist-note">' + S.esc(S.waitlistNote) + '</p>' : '') +
          '</div></article>';
      }).join('');
      grid.querySelectorAll('[data-add]').forEach(function (b) {
        b.addEventListener('click', function () {
          var r = S.Cart.add(b.getAttribute('data-add'), 1);
          S.toast(r.message);
          if (r.ok) S.openDrawer();
        });
      });
    }
    var pre = document.getElementById('home-prelaunch');
    if (pre && S.config().prelaunch_pricing) pre.textContent = S.config().prelaunch_note;
    document.addEventListener('saluenta:auth', render);
    render();
  });
})();
