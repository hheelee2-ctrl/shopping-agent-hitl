import { describe, expect, it } from 'vitest';
import { initialState, reduce } from '../state/console';
import { benefitsOf, dayLabel, elapsed, liveLine, statusOf } from './model';

const ev = (s: typeof initialState, event: Parameters<typeof reduce>[1] extends infer A ? A : never) => reduce(s, event);

describe('작업 상태', () => {
  it('시작하면 작업 중, 제안에서 멈추면 내 차례', () => {
    let s = reduce(initialState, { type: 'start' });
    expect(statusOf(s)).toBe('working');
    s = ev(s, { type: 'event', event: { type: 'plan', steps: [], requiresApproval: true } });
    expect(statusOf(s)).toBe('mine');
    expect(liveLine(s)).toBe('맡길지 여쭤보는 중');
  });
  it('[R1] 알아서 결제하는 중이면 내 차례가 아니다. 묻는 결제면 내 차례다', () => {
    const s = reduce(initialState, { type: 'start' });
    const auto = ev(s, { type: 'event', event: { type: 'payment_gate', itemIds: [], total: 1, limit: 2, exceeded: false, auto: true } });
    expect(statusOf(auto)).toBe('working');
    const ask = ev(s, { type: 'event', event: { type: 'payment_gate', itemIds: [], total: 1, limit: 2, exceeded: false } });
    expect(statusOf(ask)).toBe('mine');
  });
  it('지금 하는 일 한 줄은 진행 중인 단계의 이름이다', () => {
    let s = reduce(initialState, { type: 'start' });
    s = ev(s, { type: 'event', event: { type: 'tool_call', id: 't1', tool: 'compare', label: { ko: '판매처 비교', en: '' }, status: 'running' } });
    expect(liveLine(s)).toBe('판매처 비교 중…');
  });
});

describe('표시', () => {
  it('경과 시간', () => {
    expect(elapsed(72000)).toBe('1:12');
    expect(elapsed(5000)).toBe('0:05');
  });
  it('날짜 묶음', () => {
    const now = new Date(2026, 11, 10, 15).getTime();
    expect(dayLabel(new Date(2026, 11, 10, 9).getTime(), now)).toBe('오늘');
    expect(dayLabel(new Date(2026, 11, 9, 23).getTime(), now)).toBe('어제');
    expect(dayLabel(new Date(2026, 11, 1).getTime(), now)).toBe('12월 1일');
  });
  it('내가 받은 것은 영수증의 합이다', () => {
    const r = { orders: [{ id: 'a', sellerId: 's', total: 100, arriveAt: 0, productIds: [], commission: true }], total: 100, saved: 10, points: 1 };
    expect(benefitsOf([r, r])).toEqual({ orders: 2, spent: 200, saved: 20, points: 2 });
  });
});
