import type { Receipt } from '../engine/types';
import { officialId, sellerOf } from '../store/sellers';
import type { Store } from '../store/store';
import type { Order } from '../store/types';

/** 데모 적립률. 실제 서비스의 적립률이 아니고, 화면에도 데모로 표시한다 */
export const DEMO_POINT_RATE = 0.01;

/** 주문들로 영수증을 만든다. 아낀 금액은 같은 상품의 공식몰 가격과 실제로 담은 가격의 차이(공식몰 판매가 없으면 0) */
export function receiptOf(orders: Order[], store: Store): Receipt {
  const total = orders.reduce((a, o) => a + o.total, 0);
  let saved = 0;
  for (const o of orders) {
    for (const l of o.lines) {
      const p = store.getProduct(l.productId);
      const ref = p && store.getOffer(l.productId, officialId(p.brand));
      if (ref && ref.price > l.priceAtAdd) saved += (ref.price - l.priceAtAdd) * l.qty;
    }
  }
  return {
    orders: orders.map((o) => ({
      id: o.id, sellerId: o.sellerId, total: o.total, arriveAt: o.arriveAt,
      productIds: o.lines.map((l) => l.productId),
      commission: (sellerOf(o.sellerId).commission ?? 0) > 0,
    })),
    total,
    saved,
    points: Math.floor(total * DEMO_POINT_RATE),
  };
}
