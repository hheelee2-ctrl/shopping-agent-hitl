import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../engine/types';
import { DEFAULT_PROFILE } from '../store/catalog';
import { SELLERS } from '../store/sellers';
import { createStore } from '../store/store';
import { RuleAgent } from './agent';
import { receiptOf } from './receipt';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
/** 상품을 파는 공식몰 id */
const h0Brand = (pid: string) => createStore().offersOf(pid)[0].sellerId;

/** v2 흐름: 언제나 제안(plan)에서 멈추고, 사람이 "알아서 해 줘"(trust) 또는 "내가 고를게"(approve)로 답한다 */
function setup(request: string, opts: { limit?: number } = {}) {
  const store = createStore();
  const events: AgentEvent[] = [];
  const agent = new RuleAgent(store, () => Promise.resolve());
  agent.start({ request, dial: 'always', limit: opts.limit ?? 300000, sizes: DEFAULT_PROFILE }, (e) => events.push(e));
  const until = async (pred: (e: AgentEvent) => boolean) => {
    for (let i = 0; i < 300; i++) {
      if (events.some(pred)) return;
      await tick();
    }
    throw new Error('timeout: ' + JSON.stringify(events.map((e) => e.type)));
  };
  return { store, agent, events, until };
}
const last = <T extends AgentEvent['type']>(events: AgentEvent[], type: T) =>
  [...events].reverse().find((e) => e.type === type) as Extract<AgentEvent, { type: T }> | undefined;

describe('[R2] 맡길지는 일마다 묻는다', () => {
  it('제안에서 멈추고, 답하기 전에는 아무것도 하지 않는다', async () => {
    const h = setup('검정 울 코트, 20만원 이하');
    await h.until((e) => e.type === 'plan');
    await tick();
    expect(last(h.events, 'plan')!.requiresApproval).toBe(true);
    expect(h.events.some((e) => e.type === 'tool_call')).toBe(false);
  });
  it('[R1] "알아서 해 줘"라고 답하면 그 일의 결제까지 동의다. 묻지 않고 결제해 주문이 생긴다', async () => {
    const h = setup('검정 울 코트, 20만원 이하');
    await h.until((e) => e.type === 'plan');
    h.agent.trust();
    await h.until((e) => e.type === 'result');
    expect(last(h.events, 'result')!.status).toBe('done');
    expect(h.store.getState().orders).toHaveLength(1);
    expect(last(h.events, 'payment_gate')).toMatchObject({ auto: true, exceeded: false });
    expect(h.events.some((e) => e.type === 'needs_input')).toBe(false);
  });
  it('"내가 고를게"라고 답하면 담기와 결제를 하나씩 묻는다', async () => {
    const h = setup('검정 울 코트, 20만원 이하');
    await h.until((e) => e.type === 'plan');
    h.agent.approve();
    await h.until((e) => e.type === 'tool_call' && e.tool === 'cart_add' && e.status === 'awaiting-approval');
    expect(h.store.getState().cart).toHaveLength(0);
    h.agent.approve();
    await h.until((e) => e.type === 'payment_gate');
    await tick(); await tick();
    expect(last(h.events, 'payment_gate')!.auto).toBeFalsy();
    expect(h.store.getState().orders).toHaveLength(0);
  });
  it('제안을 거절하면 아무것도 하지 않는다', async () => {
    const h = setup('검정 울 코트, 20만원 이하');
    await h.until((e) => e.type === 'plan');
    h.agent.reject();
    await h.until((e) => e.type === 'result');
    expect(last(h.events, 'result')!.status).toBe('cancelled');
    expect(h.store.getState().cart).toHaveLength(0);
  });
});

describe('[R3] 알아서 맡겨도 한도는 따로 지킨다', () => {
  it('합계가 한도를 넘으면 "알아서"를 받았어도 결제 전에 멈춘다', async () => {
    const h = setup('검정 울 코트, 20만원 이하', { limit: 100000 });
    await h.until((e) => e.type === 'plan');
    h.agent.trust();
    await h.until((e) => e.type === 'payment_gate');
    await tick(); await tick();
    expect(last(h.events, 'payment_gate')).toMatchObject({ exceeded: true });
    expect(last(h.events, 'payment_gate')!.auto).toBeFalsy();
    expect(h.store.getState().orders).toHaveLength(0);
  });
});

describe('[R4] 금액이 늘면 늘어난 만큼 보여 주고 다시 묻는다', () => {
  it('알아서 결제하려는 순간 가격이 오르면 결제하지 않고, 늘어난 금액을 알려 준다', async () => {
    const h = setup('검정 울 코트, 20만원 이하');
    await h.until((e) => e.type === 'plan');
    // 담기는 순간 판매처 가격이 오른다(담긴 줄은 담은 시점 가격을 유지하므로 결제 직전 재확인에서 걸린다)
    let bumped = false;
    h.store.subscribe(() => {
      if (bumped || !h.store.getState().cart.some((l) => l.productId === 'c1')) return;
      bumped = true;
      h.store.setPrice('c1', 199000);
    });
    h.agent.trust();
    await h.until((e) => e.type === 'needs_input' && e.id.startsWith('q-payfix'));
    const q = last(h.events, 'needs_input')!;
    expect(q.question.ko).toContain('21,000원 늘어');
    expect(h.store.getState().orders).toHaveLength(0);
    h.agent.answer('refresh');
    await h.until((e) => e.type === 'payment_gate' && e.total === 199000);
    await tick(); await tick();
    // 늘어난 금액에는 따로 동의하지 않았으니 알아서 결제하지 않는다
    expect(last(h.events, 'payment_gate')).toMatchObject({ total: 199000, increase: 21000 });
    expect(last(h.events, 'payment_gate')!.auto).toBeFalsy();
    expect(h.store.getState().orders).toHaveLength(0);
    h.agent.approve();
    await h.until((e) => e.type === 'result');
    expect(h.store.getState().orders[0].total).toBe(199000);
  });
});

describe('[R10] 수수료는 추천에 넣지 않는다', () => {
  it('다른 브랜드가 수수료를 더 내도 맡긴 일에서 고르는 상품은 같다', async () => {
    const pickOf = async () => {
      const h = setup('검정 울 코트, 20만원 이하');
      await h.until((e) => e.type === 'plan');
      h.agent.trust();
      await h.until((e) => e.type === 'result');
      return h.store.getState().orders[0].lines[0].productId;
    };
    const before = await pickOf();
    const saved = Object.fromEntries(Object.values(SELLERS).map((s) => [s.id, s.commission]));
    try {
      const chosen = h0Brand(before);
      for (const s of Object.values(SELLERS)) s.commission = s.id === chosen ? 0 : 0.3;
      expect(await pickOf()).toBe(before);
    } finally {
      for (const s of Object.values(SELLERS)) s.commission = saved[s.id];
    }
  });
  it('결과 영수증에 수수료를 내는 판매처를 표시한다', async () => {
    const h = setup('검정 울 코트, 20만원 이하');
    await h.until((e) => e.type === 'plan');
    h.agent.trust();
    await h.until((e) => e.type === 'result');
    const r = last(h.events, 'result')!.receipt!;
    expect(r.orders).toHaveLength(1);
    const sid = r.orders[0].sellerId;
    expect(r.orders[0].commission).toBe((SELLERS[sid].commission ?? 0) > 0);
  });
});

describe('영수증', () => {
  it('합계와 데모 적립을 계산한다', () => {
    const store = createStore();
    store.addToCart('c1', 'agent', 'M');
    const orders = store.checkout('agent')!;
    const r = receiptOf(orders, store);
    expect(r.total).toBe(orders.reduce((a, o) => a + o.total, 0));
    expect(r.points).toBe(Math.floor(r.total * 0.01));
  });
});
