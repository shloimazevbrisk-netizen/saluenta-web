(function () {
  var S = window.Saluenta;
  S.ready(function () {
    var grid = document.getElementById('grid');
    var q = document.getElementById('q');
    var cat = document.getElementById('cat');
    var none = document.getElementById('no-results');
    var cats = [];
    S.products().forEach(function (p) { if (cats.indexOf(p.category) < 0) cats.push(p.category); });
    cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; cat.appendChild(o); });
    var params = new URLSearchParams(location.search);
    if (params.get('q')) q.value = params.get('q');
    if (params.get('category') && cats.indexOf(params.get('category')) >= 0) cat.value = params.get('category');
    var pre = document.getElementById('prelaunch');
    if (S.config().prelaunch_pricing) pre.textContent = S.config().prelaunch_note;

    function card(p) {
      var url = 'product.html?slug=' + encodeURIComponent(p.slug);
      var ok = S.inStock(p);
      var biz = S.isBusiness();
      var bulk = S.bulkFrom(p);
      var bulkLine = '';
      if (ok) {
        bulkLine = biz && bulk != null
          ? '<div class="pcard-bulk"><span class="bulk-badge">Bulk from ' + S.money(bulk) + '</span> at ' + S.bulkMin(p) + '+ units</div>'
          : '<div class="pcard-bulk"><span class="bulk-badge">Wholesale bulk pricing</span> for pharmacy &amp; business accounts</div>';
      }
      return '<article class="pcard" data-slug="' + S.esc(p.slug) + '">' +
        '<a class="pcard-img" href="' + url + '" tabindex="-1" aria-hidden="true"><img src="' + S.esc(p.image) + '" alt="' + S.esc(p.image_alt) + '" loading="lazy" width="800" height="600"></a>' +
        '<div class="pcard-body">' +
          '<span class="pcard-cat">' + S.esc(p.category) + '</span>' +
          '<a class="pcard-name" href="' + url + '">' + S.esc(p.name) + '</a>' +
          '<p class="pcard-desc">' + S.esc(p.short_description) + '</p>' +
          S.priceCompareHTML(p, 1) +
          bulkLine +
          '<div>' + S.stockHTML(p) + '</div>' +
          '<div class="pcard-actions">' +
            (ok ? '<button type="button" class="btn btn-ink btn-sm" data-add="' + S.esc(p.slug) + '">Add to Cart</button>'
                : (S.isWaitlist() ? '<a class="btn btn-ink btn-sm" href="' + S.waitlistSignupURL(p) + '">Join the Restock Waitlist</a>' : '<button type="button" class="btn btn-ink btn-sm" disabled aria-disabled="true">Out of Stock</button>')) +
            '<a class="btn btn-outline btn-sm" href="' + url + '">Details</a>' +
          '</div>' +
          (!ok && S.isWaitlist() ? '<p class="waitlist-note">' + S.esc(S.waitlistNote) + '</p>' : '') +
        '</div>' +
      '</article>';
    }
    function render() {
      var term = q.value.trim().toLowerCase();
      var c = cat.value;
      var list = S.products().filter(function (p) {
        var hay = (p.name + ' ' + p.short_description + ' ' + p.category + ' ' + p.sku).toLowerCase();
        return (!term || hay.indexOf(term) >= 0) && (!c || p.category === c);
      });
      grid.innerHTML = list.map(card).join('');
      none.hidden = list.length > 0;
      grid.querySelectorAll('[data-add]').forEach(function (b) {
        b.addEventListener('click', function () {
          var r = S.Cart.add(b.getAttribute('data-add'), 1);
          S.toast(r.message);
          if (r.ok) S.openDrawer();
        });
      });
    }
    q.addEventListener('input', render);
    cat.addEventListener('change', render);
    document.addEventListener('saluenta:auth', render);
    render();
  });
})();
