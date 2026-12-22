(function () {
  var S = window.Saluenta;
  var STAGES = ['Order Received', 'Payment Verified', 'Sent to Fulfillment', 'Shipped with Carrier Tracking', 'Delivered'];
  S.ready(function () {
    var form = document.getElementById('track-form');
    var out = document.getElementById('track-result');
    function stagesHTML(stage) {
      return '<ol class="tracker">' + STAGES.map(function (s, i) {
        var n = i + 1;
        var cls = n < stage ? 'done' : (n === stage ? 'current' : '');
        return '<li class="' + cls + '"' + (n === stage ? ' aria-current="step"' : '') + '>' + s + '</li>';
      }).join('') + '</ol>';
    }
    function lookup(id, email) {
      id = (id || '').trim().toUpperCase();
      if (!id) { out.innerHTML = '<p class="cline-problem" style="margin-top:16px">Please enter your order number.</p>'; return; }
      var o = S.Orders.find(id, email);
      if (!o) {
        out.innerHTML = '<div class="track-result"><p><strong>We could not find order ' + S.esc(String(id).replace(/-/g, ' ')) + '.</strong></p>' +
          '<p class="ship-note">Please check the order number and email. If you still need help, email <a href="mailto:support@saluenta.com?subject=' + encodeURIComponent('Order Tracking ' + id) + '" style="text-decoration:underline">support@saluenta.com</a> with your order number and we will look it up for you.</p></div>';
        return;
      }
      var stage = o.status_stage || 1;
      out.innerHTML = '<div class="track-result" id="track-found"><p class="muted">Order</p><p class="order-id">' + S.esc(String(o.id).replace(/-/g, ' ')) + '</p>' +
        '<p style="margin-top:6px">Placed ' + new Date(o.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) + ' &middot; Current status: <strong>' + STAGES[stage - 1] + '</strong></p>' +
        (o.status_note ? '<p class="ship-note">' + S.esc(o.status_note) + '</p>' : '') +
        stagesHTML(stage) +
        (o.tracking_number ? '<p style="margin-top:14px">Carrier: ' + S.esc(o.carrier || '') + ' &middot; Tracking: <strong>' + S.esc(o.tracking_number) + '</strong></p>' : '') +
        '<div class="mini-lines" style="margin-top:14px">' + o.items.map(function (i) { return '<div class="mini-line"><span>' + i.qty + ' &times; ' + S.esc(i.name) + '</span><span>' + S.money(i.line_total) + '</span></div>'; }).join('') +
          '<div class="mini-line"><strong>Total</strong><strong>' + S.money(o.total) + '</strong></div></div>' +
        '<p class="ship-note">Need help with this order? Email <a href="mailto:support@saluenta.com?subject=' + encodeURIComponent('Order ' + o.id) + '" style="text-decoration:underline">support@saluenta.com</a>.</p></div>';
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      lookup(document.getElementById('t-id').value, document.getElementById('t-email').value);
    });
    var p = new URLSearchParams(location.search);
    if (p.get('order')) {
      document.getElementById('t-id').value = p.get('order');
      document.getElementById('t-email').value = p.get('email') || '';
      lookup(p.get('order'), p.get('email') || '');
    }
  });
})();
