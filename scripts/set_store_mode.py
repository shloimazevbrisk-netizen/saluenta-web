#!/usr/bin/env python3
"""Switch the Saluenta catalog between store modes.

  python3 scripts/set_store_mode.py preview    # staging: show current stock_qty values
  python3 scripts/set_store_mode.py waitlist   # Day 1: every stock_qty becomes 0 (Waitlist / Wholesale Inquiry)
  python3 scripts/set_store_mode.py live       # after real stock is received in FBA/3PL: normal stock rules
  python3 scripts/set_store_mode.py status     # show current mode and stock

"waitlist" also saves the current stock numbers to data/stock_snapshot.json so they can be
restored later with --restore. The storefront treats store_mode "waitlist" as stock 0 for
every product, so nothing can be added to the cart or checked out.
"""
import json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG = os.path.join(ROOT, 'data', 'products.json')
SNAP = os.path.join(ROOT, 'data', 'stock_snapshot.json')
MODES = ('preview', 'waitlist', 'live')

def main():
    args = sys.argv[1:]
    if not args or (args[0] not in MODES and args[0] != 'status'):
        print(__doc__); sys.exit(1)
    data = json.load(open(CATALOG))
    if args[0] == 'status':
        print('store_mode:', data.get('store_mode'))
        for p in data['products']:
            print(' ', p['sku'], p['stock_qty'])
        return
    mode = args[0]
    if mode == 'waitlist':
        if data.get('store_mode') != 'waitlist':
            json.dump({p['sku']: p['stock_qty'] for p in data['products']}, open(SNAP, 'w'), indent=2)
        for p in data['products']:
            p['stock_qty'] = 0
            p['max_order_qty'] = 0
    elif '--restore' in args and os.path.exists(SNAP):
        snap = json.load(open(SNAP))
        for p in data['products']:
            if p['sku'] in snap:
                p['stock_qty'] = snap[p['sku']]
                p['max_order_qty'] = max(p.get('max_order_qty') or 0, snap[p['sku']])
    data['store_mode'] = mode
    json.dump(data, open(CATALOG, 'w'), indent=2, ensure_ascii=False)
    open(CATALOG, 'a').write('\n')
    print('store_mode set to', mode)

if __name__ == '__main__':
    main()
