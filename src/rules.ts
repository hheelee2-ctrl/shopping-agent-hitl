import type { L } from './engine/types';
import counts from './rules.counts.json';

/**
 * 승인 설계 규칙 10가지. Nod가 '사람이 어디서 개입하는가'에 대해 지키는 약속이다.
 * 각 규칙은 테스트 이름의 [R1] 같은 태그로 테스트와 묶이고, scripts/rules.mjs가 규칙마다 테스트 수를 센다.
 * 테스트가 하나도 없는 규칙이 있으면 검사(npm run check)가 실패한다.
 * 화면에서는 리뷰 모드(설계 보기)와 랜딩 플레이북이 이 목록을 그대로 보여준다.
 */
export type RuleId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'R9' | 'R10';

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
    name: { ko: '결제는 내가 동의한 만큼만 해요', en: 'A person approves every payment' },
    problem: { ko: '에이전트가 혼자 판단해 결제하면 되돌리기 어려운 일이 생겨요.', en: 'An agent paying on its own judgment does what cannot be undone.' },
    rule: { ko: '주문은 동의가 있어야만 만들어져요. 그 일에 "알아서 해 줘"라고 답했을 때, 결제 확인 카드에서 직접 승인했을 때, 미리 조건을 정해 맡긴 가격 지켜보기일 때만 결제해요.', en: 'Orders exist only with a person\'s consent, given in the conversation: "handle it" on that task, approval on the payment card, or a preset and pre-approved price watch (R9).' },
    where: { ko: '제안 카드의 "알아서 해 줘", 결제 확인 카드, 가격 지켜보기', en: '"Handle it" on the proposal card, payment card, price watch' },
  },
  {
    id: 'R2',
    name: { ko: '맡길지는 일마다 물어요', en: 'Ask about delegation for each task' },
    problem: { ko: '한 번 "알아서"로 정해 두면 모든 일에 똑같이 적용돼요. 코트 한 벌과 생필품 재주문은 맡기고 싶은 정도가 달라요.', en: 'A single global "do it all" weighs every task the same, though a coat and a restock deserve different trust.' },
    rule: { ko: '설정 화면 대신, 일을 시작할 때마다 무엇을 어떤 조건으로 할지 먼저 보여 주고 맡길지 물어요. 답하기 전에는 아무것도 하지 않아요. "알아서 해 줘"면 결제까지 하고, "내가 고를게"면 담기와 결제를 하나씩 물어요.', en: 'No settings screen: every task starts with a proposal and a question. Nothing happens before the answer. "Handle it" covers adding and paying; "I\'ll choose" asks at each add and at payment.' },
    where: { ko: '제안 카드', en: 'Proposal card' },
  },
  {
    id: 'R3',
    name: { ko: '맡겨도 한도를 넘기 전엔 멈춰요', en: 'The payment limit holds even when trusted' },
    problem: { ko: '"알아서"로 맡기면 큰 금액도 그대로 결제될 수 있어요.', en: 'With "do it all", large totals slip through.' },
    rule: { ko: '합계가 정해 둔 한도를 넘으면 얼마나 맡겼든 결제 전에 멈추고, 넘겨서 살지는 직접 정하게 해요.', en: 'Over the limit, the agent stops at any level and the person decides whether to go over.' },
    where: { ko: '결제 확인 카드의 한도 표시, 나 탭의 결제 한도', en: 'Limit bar on the payment card, over-budget question' },
  },
  {
    id: 'R4',
    name: { ko: '가격이 바뀌면 다시 물어요', en: 'No stale approvals' },
    problem: { ko: '승인한 뒤 가격이나 재고가 바뀌면, 그 승인은 보지 못한 조건에 동의한 셈이 돼요.', en: 'If price or stock changes after approval, the approval covers terms the person never saw.' },
    rule: { ko: '담기 직전과 결제 직전에 가격과 재고를 한 번 더 확인해요. 바뀌었으면 진행하지 않고 바뀐 내용으로 다시 물어요. 금액이 늘었으면 늘어난 만큼을 따로 보여 주고, "알아서"로 맡긴 일이어도 다시 동의를 받아요.', en: 'Check again right before adding and paying; if anything changed, do nothing and ask with the new terms. Show any increase on its own and ask again even after "handle it".' },
    where: { ko: '결제 확인 카드의 늘어난 금액, 결제 전 다시 묻는 카드', en: 'Price warning on the add card, re-check before payment' },
  },
  {
    id: 'R5',
    name: { ko: '헷갈리면 멈추고 물어요', en: 'When unsure, stop and ask' },
    problem: { ko: '정해 둔 순서대로만 물으면, 정작 물어야 할 때는 지나치고 엉뚱한 때 물어요.', en: 'Scripted questions ignore what actually changed.' },
    rule: { ko: '모르는 말이 있을 때, 무슨 옷인지 알 수 없을 때, 후보끼리 점수가 비슷할 때, 찾는 게 없을 때, 사이즈를 모르거나 품절일 때, 이미 담은 상품일 때만 멈추고 고를 수 있게 해요.', en: 'Stop with options only on computed triggers: unknown words, unclear type, close scores, no result, size, duplicates.' },
    where: { ko: '대화 안의 질문 카드', en: 'Question cards' },
  },
  {
    id: 'R6',
    name: { ko: '무엇을 알아들었고 왜 골랐는지 보여 줘요', en: 'Show intent and confidence' },
    problem: { ko: '결과만 보면 에이전트가 내 말을 어떻게 알아들었는지, 왜 이걸 골랐는지 알 수 없어요.', en: 'Results alone hide what the agent understood and why it chose.' },
    rule: { ko: '알아들은 조건을 먼저 보여 주고, 후보마다 얼마나 잘 맞는지와 고른 이유를 한 줄씩 붙여요. 잘 맞는 정도는 요청한 조건만 보고 정해요.', en: 'Restate the request in a sentence; give every candidate a confidence level and a one-line reason, based on the request alone.' },
    where: { ko: '제안 카드의 조건, 후보 카드의 이유', en: 'Restatement, chips, candidate confidence' },
  },
  {
    id: 'R7',
    name: { ko: '한 일은 남기고, 결제 전이면 되돌릴 수 있어요', en: 'Every action is logged and undoable' },
    problem: { ko: '에이전트가 무엇을 했는지 모르면 다시 맡기기 어려워요.', en: 'You cannot delegate what you cannot see afterwards.' },
    rule: { ko: '한 일은 모두 작업 카드에 남겨요. 결제 전에 한 일은 되돌릴 수 있고, 결제한 뒤에는 되돌리지 않아요.', en: 'Log every action on the task card; undo anything before payment. Undo after payment is blocked.' },
    where: { ko: '작업 카드의 진행 내역과 되돌리기, 한 일 탭', en: 'Activity, timeline, undo' },
  },
  {
    id: 'R8',
    name: { ko: '저장한 취향보다 이번 요청이 먼저예요', en: 'The request beats the profile' },
    problem: { ko: '저장한 취향이 이번 요청을 덮어 버리면, 말한 것과 다른 옷을 골라요.', en: 'A saved profile that overrides the request picks what you did not ask for.' },
    rule: { ko: '내 스타일은 추천 순서에만 살짝 반영해요. 요청에 스타일, 색, 소재를 말했다면 그 부분은 취향을 쓰지 않아요. 피하는 소재 때문에 뺀 상품이 있으면 알려 줘요.', en: 'My style only nudges ranking. Request styles, colors and materials switch it off; excluded materials are logged.' },
    where: { ko: '후보 카드의 이유', en: '"My style" chip, candidate reasons' },
  },
  {
    id: 'R9',
    name: { ko: '자리에 없을 때는 정해 둔 조건 안에서만 움직여요', en: 'When you are away, only within preset terms' },
    problem: { ko: '"15만원 이하면 사 줘"에는 말하지 않은 조건이 많아요. 가격만 보고 사면 맞지 않는 사이즈나 예상보다 큰 배송비를 떠안게 돼요.', en: '"Buy it under 150k" hides many terms. Buying on price alone means wrong sizes, shipping and overseas sellers.' },
    rule: { ko: '가격이 내려와도 사이즈나 배송비 포함 금액 같은 조건이 하나라도 어긋나면 사지 않고 이유를 알려 줘요. 조건이 다 맞으면 살지 먼저 물어요. 미리 맡긴 경우에만 묻지 않고 사고, 그 맡김은 한 번 사면 끝나요.', en: 'A price watch buys only with size, total with shipping, seller type and deadline set and pre-approved. If any term fails when the price drops, it does not buy and logs why. The pre-approval is used once.' },
    where: { ko: '지켜보기 카드, 대화로 알려 주는 가격 소식', en: 'Price-watch setup, watch log' },
  },
  {
    id: 'R10',
    name: { ko: '수수료는 추천에 넣지 않아요', en: 'Commission never changes recommendations' },
    problem: { ko: 'Nod는 결제까지 끝난 주문에서 브랜드가 내는 수수료로 돈을 벌어요. 수수료가 추천에 섞이면 나 대신 브랜드를 위해 고르게 돼요.', en: 'Nod earns a commission brands pay on completed orders. If it leaks into recommendations, Nod picks for brands, not for you.' },
    rule: { ko: '어떤 상품을 고를지는 요청과 사이즈, 가격으로만 정하고 수수료는 계산에 넣지 않아요. 수수료를 내는 브랜드인지는 결과 카드에 적고, 광고 자리는 팔지 않아요.', en: 'Picks depend only on the request, size and price, never on commission. The result card says whether the brand pays one. No ad slots are sold.' },
    where: { ko: '결과 카드의 수수료 표시', en: 'Commission note on the result card' },
  },
];

/** 규칙마다 묶인 테스트 수 (scripts/rules.mjs가 만든다) */
export const RULE_TESTS = counts as Record<RuleId, number>;
export const ruleOf = (id: RuleId) => RULES.find((r) => r.id === id)!;
