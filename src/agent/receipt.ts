import type { Receipt } from '../engine/types';
import { sellerOf } from '../store/sellers';
import type { Store } from '../store/store';
import type { Order } from '../store/types';

/** 데모 적립률. 실제 서비스의 적립률이 아니고, 화면에도 데모로 표시한다 */
export const DEMO_POINT_RATE = 0.01;

/** 주문들로 영수증을 만든다 */
export function receiptOf(orders: Order[], _store?: Store): Receipt {
  const total = orders.reduce((a, o) => a + o.total, 0);
  return {
    orders: orders.map((o) => ({
      id: o.id, sellerId: o.sellerId, total: o.total, arriveAt: o.arriveAt,
      productIds: o.lines.map((l) => l.productId),
      commission: (sellerOf(o.sellerId).commission ?? 0) > 0,
    })),
    total,
    points: Math.floor(total * DEMO_POINT_RATE),
  };
}
