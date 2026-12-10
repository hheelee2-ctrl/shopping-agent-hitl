import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from '../store/catalog';
import { parseMulti } from '../store/parser';
import { createStore } from '../store/store';
import { openingSuggestions } from './suggest';

describe('먼저 건네는 제안', () => {
  it('제안 세 개: 찾아 주기, 가격 지켜보기, 두 개 한 번에', () => {
    const s = openingSuggestions(createStore(), DEFAULT_PROFILE);
    expect(s.map((x) => x.kind)).toEqual(['ask', 'watch', 'ask']);
  });
  it('찾아 주기 제안의 요청은 해석했을 때 모르는 말이 없다', () => {
    for (const s of openingSuggestions(createStore(), DEFAULT_PROFILE)) {
      if (s.kind !== 'ask') continue;
      const p = parseMulti(s.request);
      expect(p.items.every((i) => i.unknown.length === 0)).toBe(true);
    }
  });
  it('지켜보기 제안은 내 사이즈 재고가 있는 상품이다', () => {
    const store = createStore();
    const w = openingSuggestions(store, DEFAULT_PROFILE).find((x) => x.kind === 'watch');
    expect(w && w.kind === 'watch' && (store.getProduct(w.productId)!.sizes[w.size] ?? 0) > 0).toBe(true);
  });
  it('"지켜보던" 같은 지난 행동을 지어내지 않는다', () => {
    const text = openingSuggestions(createStore(), DEFAULT_PROFILE).map((s) => s.title + s.body).join(' ');
    expect(text).not.toMatch(/지켜보던|보셨던|사셨던|지난번/);
  });
});
