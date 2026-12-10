import type { SizeProfile } from '../engine/types';
import { CATEGORY_L, COLOR_L } from '../store/labels';
import type { Store } from '../store/store';
import type { Product } from '../store/types';

/**
 * Nod가 먼저 건네는 제안. 사람이 한 적 없는 일을 했다고 말하지 않는다:
 * "지켜보던"이 아니라 "지켜볼까요?"처럼, 지금 진열대와 내 사이즈로 할 수 있는 일만 제안한다.
 */
export type Suggestion =
  | { kind: 'ask'; id: string; title: string; body: string; request: string }
  | { kind: 'watch'; id: string; title: string; body: string; productId: string; size: string };

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
/** 만 원 단위로 올림한 예산(제안 문구용) */
const roundUp = (n: number) => Math.ceil(n / 10000) * 10000;

/** 사이즈가 내 사이즈로 남아 있는 상품만 */
const fits = (p: Product, sizes: SizeProfile) => {
  const want = p.category === 'pants' || p.category === 'skirt' ? sizes.bottom : ['sneakers', 'loafers', 'heels', 'boots'].includes(p.category) ? sizes.shoe : sizes.top;
  return want ? (p.sizes[want] ?? 0) > 0 : false;
};
const sizeOf = (p: Product, sizes: SizeProfile) =>
  (p.category === 'pants' || p.category === 'skirt' ? sizes.bottom : ['sneakers', 'loafers', 'heels', 'boots'].includes(p.category) ? sizes.shoe : sizes.top) ?? 'M';

/** 처음 대화를 열었을 때 보여 줄 제안 세 개. 같은 진열대·사이즈면 같은 제안이 나온다. */
export function openingSuggestions(store: Store, sizes: SizeProfile): Suggestion[] {
  const all = Object.values(store.getState().products).filter((p) => p.stock > 0);
  const out: Suggestion[] = [];

  // 1) 겨울 아우터 하나: 내 사이즈가 있는 코트 중 중간 가격대
  const coats = all.filter((p) => p.category === 'coat' && fits(p, sizes)).sort((a, b) => a.price - b.price);
  const coat = coats[Math.floor(coats.length / 2)];
  if (coat) {
    const color = COLOR_L[coat.colors[0]].ko;
    const budget = roundUp(coat.price * 1.1);
    out.push({
      kind: 'ask', id: 's-coat', title: `${color} 코트, ${won(budget)} 이하`,
      body: `${sizes.top ?? 'M'} 사이즈로 판매처까지 비교해서 골라 드릴게요.`,
      request: `${color} 코트 ${sizes.top ?? 'M'}, ${budget / 10000}만원 이하`,
    });
  }

  // 2) 가격 지켜보기: 판매처 가격 차가 큰(그래서 내릴 여지가 있는) 상품
  const spread = (p: Product) => {
    const ps = store.offersOf(p.id).map((o) => o.price);
    return ps.length > 1 ? Math.max(...ps) - Math.min(...ps) : 0;
  };
  const watch = all.filter((p) => p.id !== coat?.id && p.category !== 'coat' && fits(p, sizes)).sort((a, b) => spread(b) - spread(a) || a.id.localeCompare(b.id))[0];
  if (watch) {
    out.push({
      kind: 'watch', id: 's-watch', title: `${watch.name.ko}, 가격 내리면 알려 드릴까요?`,
      body: `지금 ${won(watch.price)}부터예요. 판매처마다 가격이 달라서 내려올 때가 있어요.`,
      productId: watch.id, size: sizeOf(watch, sizes),
    });
  }

  // 3) 두 가지를 한 번에: 니트 + 팬츠, 합계 예산
  out.push({
    kind: 'ask', id: 's-pair', title: `${CATEGORY_L.knit.ko}랑 ${CATEGORY_L.pants.ko}, 합계 30만원 안에서`,
    body: '두 개를 같이 맞춰 보고, 넘으면 멈추고 여쭤볼게요.',
    request: '니트랑 팬츠, 합계 30만원 이하',
  });
  return out;
}
