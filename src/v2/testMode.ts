import type { Store } from '../store/store';

/**
 * 사용자 테스트용 장치. 주소에 ?test=price-up을 붙이면, 상품이 장바구니에 담기는 순간
 * 그 상품 가격을 한 번 올린다. 결제 직전 금액이 늘었을 때 사람이 알아채는지(R4) 보려고 쓴다.
 * 평소 배포에서는 켜지지 않는다.
 */
export type TestMode = 'price-up' | null;

export function testModeOf(search: string): TestMode {
  return new URLSearchParams(search).get('test') === 'price-up' ? 'price-up' : null;
}

/** 담긴 상품마다 한 번, 담은 가격보다 rate만큼 올린다(천 원 단위). 해제 함수를 돌려준다. */
export function raisePriceOnAdd(store: Store, rate = 0.08): () => void {
  const done = new Set<string>();
  return store.subscribe(() => {
    for (const l of store.getState().cart) {
      const key = `${l.productId}@${l.sellerId}`;
      if (done.has(key)) continue;
      done.add(key);
      const to = Math.round((l.priceAtAdd * (1 + rate)) / 1000) * 1000;
      // 구독 콜백 안에서 바로 바꾸지 않고, 담기가 끝난 뒤에 바꾼다
      queueMicrotask(() => store.setPrice(l.productId, to, l.sellerId));
    }
  });
}
