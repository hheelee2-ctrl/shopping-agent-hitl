import type { L } from './engine/types';
import counts from './rules.counts.json';

/**
 * 승인 설계 규칙 11가지. Nod가 '사람이 어디서 개입하는가'에 대해 지키는 약속이다.
 * 각 규칙은 테스트 이름의 [R1] 같은 태그로 테스트와 묶이고, scripts/rules.mjs가 규칙마다 테스트 수를 센다.
 * 테스트가 하나도 없는 규칙이 있으면 검사(npm run check)가 실패한다.
 * 화면에서는 리뷰 모드(설계 보기)와 랜딩 플레이북이 이 목록을 그대로 보여준다.
 */
export type RuleId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'R9' | 'R10' | 'R11';

export interface Rule {
  id: RuleId;
  name: L;
  /** 이 규칙이 없으면 생기는 일 */
  problem: L;
  /** 지키는 방법 */
  rule: L;
  /** 화면 어디에 있나 */
  where: L;
}

export const RULES: Rule[] = [
  {
    id: 'R1',
    name: { ko: '결제는 사람이 승인한다', en: 'A person approves every payment' },
    problem: { ko: '에이전트가 혼자 판단해 결제하면 되돌릴 수 없는 일이 생긴다.', en: 'An agent paying on its own judgment does what cannot be undone.' },
    rule: { ko: '주문은 사람이 동의해야 생긴다. 동의는 대화로 한다. 그 일에 "알아서 해 줘"라고 답했거나 결제 확인 카드에서 승인했을 때, 그리고 미리 정하고 승인한 가격 지켜보기(R10)일 때만 결제한다.', en: 'Orders exist only with a person\'s consent, given in the conversation: "handle it" on that task, approval on the payment card, or a preset and pre-approved price watch (R10).' },
    where: { ko: '제안 카드의 "알아서 해 줘", 결제 확인 카드, 가격 지켜보기', en: '"Handle it" on the proposal card, payment card, price watch' },
  },
  {
    id: 'R2',
    name: { ko: '맡길지는 일마다 묻는다', en: 'Ask about delegation for each task' },
    problem: { ko: '한 번 정한 "알아서"는 모든 일에 같은 무게로 걸린다. 코트 한 벌과 생필품 재주문은 맡기고 싶은 정도가 다르다.', en: 'A single global "do it all" weighs every task the same, though a coat and a restock deserve different trust.' },
    rule: { ko: '설정 화면 대신, 할 일을 정할 때마다 무엇을 어떤 조건으로 할지 제안하고 맡길지 묻는다. 답하기 전에는 아무것도 하지 않는다. "알아서 해 줘"면 담기와 결제까지, "내가 고를게"면 담기와 결제를 하나씩 묻는다.', en: 'No settings screen: every task starts with a proposal and a question. Nothing happens before the answer. "Handle it" covers adding and paying; "I\'ll choose" asks at each add and at payment.' },
    where: { ko: '제안 카드', en: 'Proposal card' },
  },
  {
    id: 'R3',
    name: { ko: '결제 한도는 맡겼어도 지킨다', en: 'The payment limit holds even when trusted' },
    problem: { ko: '"알아서"로 맡기면 큰 금액도 그대로 진행된다.', en: 'With "do it all", large totals slip through.' },
    rule: { ko: '합계가 한도를 넘으면 얼마나 맡겼든 멈추고, 넘겨서 진행할지 사람이 정한다.', en: 'Over the limit, the agent stops at any level and the person decides whether to go over.' },
    where: { ko: '결제 확인 카드의 한도 초과 표시, 나 > 결제 한도', en: 'Limit bar on the payment card, over-budget question' },
  },
  {
    id: 'R4',
    name: { ko: '조건이 바뀌면 예전 승인을 쓰지 않는다', en: 'No stale approvals' },
    problem: { ko: '승인한 뒤 가격이나 재고가 바뀌면 그 승인은 다른 조건에 대한 동의가 된다.', en: 'If price or stock changes after approval, the approval covers terms the person never saw.' },
    rule: { ko: '담기와 결제 바로 전에 다시 확인하고, 바뀌었으면 진행하지 않고 바뀐 가격·재고로 다시 묻는다. 금액이 늘었으면 늘어난 만큼을 따로 보여 주고, "알아서"를 받았어도 늘어난 금액에는 다시 동의받는다.', en: 'Check again right before adding and paying; if anything changed, do nothing and ask with the new terms. Show any increase on its own and ask again even after "handle it".' },
    where: { ko: '결제 확인 카드의 늘어난 금액, 결제 전 재확인 질문', en: 'Price warning on the add card, re-check before payment' },
  },
  {
    id: 'R5',
    name: { ko: '모호하면 멈추고 묻는다', en: 'When unsure, stop and ask' },
    problem: { ko: '미리 정해 둔 순서대로 물으면, 상황이 바뀌어도 엉뚱한 때 묻는다.', en: 'Scripted questions ignore what actually changed.' },
    rule: { ko: '모르는 말이 있을 때, 종류를 알 수 없을 때, 후보 점수가 비슷할 때, 결과가 없을 때, 사이즈를 모르거나 품절일 때, 이미 담긴 상품일 때만 멈추고 고를 수 있게 한다.', en: 'Stop with options only on computed triggers: unknown words, unclear type, close scores, no result, size, duplicates.' },
    where: { ko: '대화 안의 질문 카드', en: 'Question cards' },
  },
  {
    id: 'R6',
    name: { ko: '무엇을 알아들었고 왜 골랐는지 보여준다', en: 'Show intent and confidence' },
    problem: { ko: '결과만 보면 에이전트가 무엇을 알아들었는지, 왜 골랐는지 알 수 없다.', en: 'Results alone hide what the agent understood and why it chose.' },
    rule: { ko: '알아들은 내용을 한 문장으로 되말하고, 후보마다 얼마나 잘 맞는지와 이유 한 줄을 붙인다. 잘 맞는 정도는 요청에만 맞춰 정한다.', en: 'Restate the request in a sentence; give every candidate a confidence level and a one-line reason, based on the request alone.' },
    where: { ko: '제안 카드의 조건 칩, 후보 카드의 이유 한 줄', en: 'Restatement, chips, candidate confidence' },
  },
  {
    id: 'R7',
    name: { ko: '한 일은 남기고 되돌릴 수 있다', en: 'Every action is logged and undoable' },
    problem: { ko: '에이전트가 무엇을 했는지 모르면 맡길 수 없다.', en: 'You cannot delegate what you cannot see afterwards.' },
    rule: { ko: '모든 행동을 작업 카드에 남기고, 결제 전 행동은 되돌릴 수 있다. 결제 후 되돌리기는 막는다.', en: 'Log every action on the task card; undo anything before payment. Undo after payment is blocked.' },
    where: { ko: '작업 카드의 진행 내역과 되돌리기, 한 일 탭', en: 'Activity, timeline, undo' },
  },
  {
    id: 'R8',
    name: { ko: '판매처를 고른 이유를 남긴다', en: 'Explain the seller choice' },
    problem: { ko: '판매가가 가장 싼 곳도 배송비를 더하면 가장 싸지 않을 수 있다.', en: 'The lowest listed price is not always the lowest total.' },
    rule: { ko: '배송비를 더한 금액과 도착 날짜로 고르고 이유를 남긴다. 해외직구만 남거나 판매처가 3곳 넘게 갈리면 묻는다.', en: 'Choose by total with shipping and deadline, and say why. Ask when only overseas is left or orders split across 3+ sellers.' },
    where: { ko: '담기 카드의 판매처와 이유, 결과 카드', en: 'Seller bars, "Why here?"' },
  },
  {
    id: 'R9',
    name: { ko: '요청이 취향보다 먼저다', en: 'The request beats the profile' },
    problem: { ko: '저장한 취향이 이번 요청을 덮으면 말한 것과 다른 걸 고른다.', en: 'A saved profile that overrides the request picks what you did not ask for.' },
    rule: { ko: '내 스타일은 추천 순서에만 살짝 반영한다. 요청에 스타일·색·소재가 있으면 그 부분은 끄고, 피하는 소재를 뺐다면 기록한다.', en: 'My style only nudges ranking. Request styles, colors and materials switch it off; excluded materials are logged.' },
    where: { ko: '후보 카드의 이유 한 줄', en: '"My style" chip, candidate reasons' },
  },
  {
    id: 'R10',
    name: { ko: '자리에 없을 때는 미리 정한 조건 안에서만', en: 'When you are away, only within preset terms' },
    problem: { ko: '"15만원 이하면 사 줘"에는 말하지 않은 조건이 많다. 가격만 보고 사면 품절 사이즈, 배송비, 해외직구를 떠안는다.', en: '"Buy it under 150k" hides many terms. Buying on price alone means wrong sizes, shipping and overseas sellers.' },
    rule: { ko: '가격 대기 구매는 사이즈·배송비 포함 총액·판매처 종류·기한을 정하고 미리 승인해야 켜진다. 가격이 내려와도 조건이 하나라도 어긋나면 사지 않고 이유를 남긴다. 미리 승인은 한 번 사면 끝난다.', en: 'A price watch buys only with size, total with shipping, seller type and deadline set and pre-approved. If any term fails when the price drops, it does not buy and logs why. The pre-approval is used once.' },
    where: { ko: '지켜보기 카드, 대화로 알리는 가격 소식', en: 'Price-watch setup, watch log' },
  },
  {
    id: 'R11',
    name: { ko: '수수료는 추천 순서를 바꾸지 않는다', en: 'Commission never changes the ranking' },
    problem: { ko: 'Nod는 결제까지 끝난 주문에 판매처가 내는 수수료로 돈을 번다. 수수료가 추천에 섞이면 사용자가 아니라 판매처를 위해 고르게 된다.', en: 'Nod earns a commission sellers pay on completed orders. If it leaks into ranking, Nod picks for sellers, not for you.' },
    rule: { ko: '판매처 순위는 배송비 포함 총액, 도착일, 반품 조건으로만 정하고 수수료는 계산에 넣지 않는다. 결과 카드에 수수료를 내는 판매처인지 표시한다. 광고 자리는 팔지 않는다.', en: 'Rank sellers by total with shipping, arrival and returns only, never by commission. The result card says whether the seller pays one. No ad slots are sold.' },
    where: { ko: '결과 카드의 수수료 표시', en: 'Commission note on the result card' },
  },
];

/** 규칙마다 묶인 테스트 수 (scripts/rules.mjs가 만든다) */
export const RULE_TESTS = counts as Record<RuleId, number>;
export const ruleOf = (id: RuleId) => RULES.find((r) => r.id === id)!;
