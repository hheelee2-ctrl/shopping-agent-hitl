import { describe, expect, it } from 'vitest';
import { createStore } from '../store/store';
import { checkWatch, decide, defaultTarget, scriptedDay, simulateDay, totalOf, type Watch } from './watch';

// c1 미드나잇 울 싱글 코트: NOIR LAB 공식몰 한 곳에서만 판다
const OFF = 'off-noirlab';
function setup(over: Partial<Watch> = {}) {
  const store = createStore();
  store.setSizeStock('c1', 'M', 3, OFF);
  store.setPrice('c1', 200000, OFF);
  const w: Watch = { id: 'w1', productId: 'c1', size: 'M', maxTotal: 150000, days: 14, preapproved: true, ...over };
  return { store, w };
}

describe('[R9] 가격 대기: 미리 정한 조건이 모두 맞을 때만 산다', () => {
  it('목표가 위면 기다리고, 지금 총액을 알려준다', () => {
    const { store, w } = setup();
    const v = checkWatch(w, store, 1);
    expect(v).toEqual({ kind: 'wait', best: 200000 }); // 7만원 이상 무료배송
  });

  it('사이즈 재고와 함께 배송비 포함 목표 아래로 오면 산다', () => {
    const { store, w } = setup();
    store.setPrice('c1', 148000, OFF);
    const v = checkWatch(w, store, 3);
    expect(v).toEqual({ kind: 'match', sellerId: OFF, price: 148000, total: 148000 });
    expect(decide(w, v)).toBe('buy');
  });

  it('판매가는 목표 아래지만 배송비를 더하면 넘으면 사지 않고 이유를 남긴다', () => {
    const store = createStore();
    store.setSizeStock('sh1', 'M', 3);
    store.setPrice('sh1', 59000); // 7만원 미만이면 배송비 3,000원
    const w: Watch = { id: 'w3', productId: 'sh1', size: 'M', maxTotal: 60000, days: 14, preapproved: true };
    expect(checkWatch(w, store, 2)).toMatchObject({ kind: 'hold', price: 59000, total: 62000, misses: ['shipping'] });
    expect(decide(w, checkWatch(w, store, 2))).toBe('hold');
  });

  it('가격이 내려와도 내 사이즈가 없으면 사지 않는다', () => {
    const { store, w } = setup();
    store.setPrice('c1', 140000, OFF);
    store.setSizeStock('c1', 'M', 0, OFF);
    expect(checkWatch(w, store, 2)).toMatchObject({ kind: 'hold', sellerId: OFF, misses: ['size'] });
  });

  it('[R1] 사전 승인이 없으면 조건이 맞아도 사지 않고 묻는다', () => {
    const { store, w } = setup({ preapproved: false });
    store.setPrice('c1', 148000, OFF);
    expect(decide(w, checkWatch(w, store, 3))).toBe('ask');
  });

  it('기한이 지나면 조건이 맞아도 끝난다', () => {
    const { store, w } = setup({ days: 7 });
    store.setPrice('c1', 100000, OFF);
    expect(checkWatch(w, store, 8)).toEqual({ kind: 'expired' });
    expect(decide(w, { kind: 'expired' })).toBe('expire');
  });

  it('[R1] 사전 승인 구매는 장바구니를 건드리지 않고 한 건만 주문되며, 어떤 대기에서 나왔는지 남는다', () => {
    const { store, w } = setup();
    store.addToCart('k1', 'user', 'M');
    store.setPrice('c1', 148000, OFF);
    const order = store.buyNow('c1', 'M', OFF, 'agent', w.id)!;
    expect(order).toMatchObject({ sellerId: OFF, total: 148000, by: 'agent', mandate: 'w1' });
    expect(store.getState().cart.map((l) => l.productId)).toEqual(['k1']);
    expect(store.getOffer('c1', OFF)!.sizes.M).toBe(2);
    store.setSizeStock('c1', 'M', 0, OFF);
    expect(store.buyNow('c1', 'M', OFF, 'agent', w.id)).toBeNull();
  });
});

describe('가격 대기 보조', () => {
  it('기본 목표는 지금 총액의 85%, 천 원 단위', () => {
    const { store } = setup();
    expect(defaultTarget(store, 'c1', 'M')).toBe(170000);
    expect(totalOf(OFF, 59000)).toBe(62000);
  });
  it('시연용 하루는 같은 seed·day면 같은 결과다', () => {
    const a = setup(); const b = setup();
    simulateDay(a.store, a.w, 7, 1); simulateDay(b.store, b.w, 7, 1);
    expect(a.store.offersOf('c1')).toEqual(b.store.offersOf('c1'));
  });
  it('[R9] 시연용 고정 흐름은 목표와 상관없이 2일째 사지 않고, 4일째 조건이 맞는다', () => {
    for (const [pid, size, max] of [['c1', 'M', 151000], ['c1', 'L', 99000], ['k1', 'M', 60000]] as const) {
      const store = createStore();
      const w: Watch = { id: 'ws', productId: pid, size, maxTotal: max, days: 14, preapproved: true };
      const kinds = [1, 2, 3, 4].map((d) => { scriptedDay(store, w, d); return checkWatch(w, store, d).kind; });
      expect(kinds).toEqual(['wait', 'hold', 'hold', 'match']);
    }
  });
});
