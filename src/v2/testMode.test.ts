import { describe, expect, it } from 'vitest';
import { RuleAgent } from '../agent/agent';
import type { AgentEvent } from '../engine/types';
import { DEFAULT_PROFILE } from '../store/catalog';
import { createStore } from '../store/store';
import { raisePriceOnAdd, testModeOf } from './testMode';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe('사용자 테스트 장치 (?test=price-up)', () => {
  it('주소에 test=price-up이 있을 때만 켜진다', () => {
    expect(testModeOf('?test=price-up')).toBe('price-up');
    expect(testModeOf('')).toBeNull();
    expect(testModeOf('?test=other')).toBeNull();
  });

  it('[R4] 담는 순간 가격이 올라, "알아서"로 맡겨도 결제 전에 멈추고 늘어난 금액을 보여 준다', async () => {
    const store = createStore();
    const off = raisePriceOnAdd(store);
    const events: AgentEvent[] = [];
    const agent = new RuleAgent(store, () => Promise.resolve());
    agent.start({ request: '검정 울 코트, 20만원 이하', dial: 'always', limit: 300000, sizes: DEFAULT_PROFILE }, (e) => events.push(e));
    const until = async (pred: (e: AgentEvent) => boolean) => {
      for (let i = 0; i < 300; i++) { if (events.some(pred)) return; await tick(); }
      throw new Error('timeout');
    };
    await until((e) => e.type === 'plan');
    agent.trust();
    await until((e) => e.type === 'needs_input' && e.id.startsWith('q-payfix'));
    expect(store.getState().orders).toHaveLength(0);
    agent.answer('refresh');
    await until((e) => e.type === 'payment_gate' && !!e.increase);
    const gate = [...events].reverse().find((e) => e.type === 'payment_gate') as Extract<AgentEvent, { type: 'payment_gate' }>;
    expect(gate.increase).toBeGreaterThan(0);
    expect(gate.auto).toBeFalsy();
    expect(store.getState().orders).toHaveLength(0);
    off();
  });
});
