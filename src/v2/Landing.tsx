import { useEffect } from 'react';
import { ArrowRight, Check } from '@phosphor-icons/react';
import { RULES, RULE_TESTS } from '../rules';
import { Pulse } from './Cards';
import './landing.css';

const testCount = Object.values(RULE_TESTS).reduce((a, n) => a + n, 0);

/** 누구에게 무엇이 돌아가는지. 데모에 있는 것과 설계로만 있는 것을 나눠 적는다(지어낸 수치 없음) */
const STAKES: { who: string; get: string; how: string; built: boolean }[] = [
  { who: '쓰는 사람', get: '고르고 비교하는 시간, 덜 낸 금액, 적립', how: '판매처마다 배송비까지 더해 가장 덜 드는 곳에서 사요. 공식몰보다 덜 냈으면 그만큼을 영수증에 적어요.', built: true },
  { who: '만든 사람', get: '끝난 주문에서만 받는 성과 수수료', how: '결제까지 끝난 주문에만 판매처가 수수료를 내요. 광고 자리는 팔지 않고, 수수료는 추천 순서에 넣지 않아요.', built: true },
  { who: '판매처', get: '이미 마음을 정한 손님, 줄어드는 반품', how: '사이즈와 조건을 확인하고 산 주문이라 맞지 않아 돌려보내는 일이 줄어요.', built: false },
  { who: '정보를 준 사람', get: '내 정보가 쓰일 때마다 적립', how: '내 핏 후기가 다른 사람의 구매 판단에 쓰이면 그때마다 적립해요.', built: false },
];

export default function Landing() {
  // #/rules로 들어오면 원칙으로 바로 내려간다
  useEffect(() => {
    if (location.hash.startsWith('#/rules')) document.getElementById('rules')?.scrollIntoView();
  }, []);

  return (
    <div className="ld">
      <header className="ld-top">
        <span className="ld-mark"><Pulse busy={false} size={10} /> Nod</span>
        <a className="ld-try" href="#/app">써 보기</a>
      </header>

      {/* 1. 한 줄 소개 */}
      <section className="ld-hero">
        <h1>말하면 골라서<br />사 주는 쇼핑 비서</h1>
        <p>찾을 옷을 말하면 Nod가 판매처까지 비교해서 골라요. 맡길지는 일마다 묻고, 맡기면 결제까지 끝내요.</p>
        <a className="ld-cta" href="#/app">대화 시작하기 <ArrowRight size={18} weight="bold" /></a>
        <small>상품과 브랜드는 모두 가상이고, 결제는 데모예요.</small>
      </section>

      {/* 2. 대화 데모 */}
      <section className="ld-sec">
        <span className="ld-eyebrow">01 · 말로 맡기기</span>
        <h2>필요한 것만<br />되물어요</h2>
        <div className="ld-phone" aria-hidden>
          <div className="ld-b me">검정 코트 M, 30만원 이하</div>
          <div className="ld-card live">
            <b>이렇게 할게요</b>
            <div className="ld-chips"><span>종류 코트</span><span>색상 블랙</span><span>예산 300,000원 이하</span></div>
            <p>알아서 할까요? "알아서 해 줘"라고 하시면 결제까지 끝내고 결과만 알려 드려요.</p>
            <div className="ld-btns"><span className="p">알아서 해 줘</span><span>내가 고를게</span></div>
          </div>
        </div>
        <p className="ld-cap">설정 화면은 없어요. 일마다 무엇을 어떤 조건으로 할지 먼저 보여 주고, 답을 듣기 전에는 아무것도 하지 않아요.</p>
      </section>

      {/* 3. 먼저 말 걸기 */}
      <section className="ld-sec">
        <span className="ld-eyebrow">02 · 먼저 말 걸기</span>
        <h2>자리에 없을 때도<br />지켜봐요</h2>
        <div className="ld-phone" aria-hidden>
          <div className="ld-b nod">가격이 한 판매처에서 내려왔어요. 그런데 270 사이즈가 품절이라 그냥 두었어요. 계속 지켜볼게요.</div>
          <div className="ld-b nod">다른 판매처에서 배송비 포함 목표가 아래로 내려왔어요. 사이즈도 있어요. 알아서 살까요?</div>
          <div className="ld-btns"><span className="p">알아서 사 줘</span><span>그만 지켜봐</span></div>
        </div>
        <p className="ld-cap">가격만 보고 사지 않아요. 사이즈, 배송비 포함 총액, 국내 판매처 조건이 모두 맞을 때만 묻고, 어긋나면 왜 안 샀는지 알려 드려요.</p>
      </section>

      {/* 4. 결제는 대화로 묻는다 */}
      <section className="ld-sec">
        <span className="ld-eyebrow">03 · 결제</span>
        <h2>금액이 바뀌면<br />다시 물어요</h2>
        <div className="ld-phone" aria-hidden>
          <div className="ld-card live">
            <b>금액이 늘었어요. 결제할까요?</b>
            <div className="ld-sum"><span>배송비 포함 합계</span><b>199,000원</b></div>
            <p>처음 맡기실 때보다 <b>21,000원</b> 늘었어요. 늘어난 금액은 다시 여쭤봐요.</p>
            <div className="ld-btns"><span className="p">결제해 줘</span><span>그만둘게</span></div>
          </div>
        </div>
        <ul className="ld-list">
          <li><Check size={16} weight="bold" />"알아서 해 줘"를 받았어도 한도를 넘거나 가격이 오르면 멈춰요.</li>
          <li><Check size={16} weight="bold" />이미 정한 건 다시 묻지 않아요.</li>
          <li><Check size={16} weight="bold" />결제 전 행동은 작업 카드에서 되돌릴 수 있어요.</li>
        </ul>
      </section>

      {/* 5. 모두에게 돌아가는 것 */}
      <section className="ld-sec">
        <span className="ld-eyebrow">04 · 누구에게 무엇이</span>
        <h2>쓰는 사람과 만든 사람,<br />정보를 준 사람까지</h2>
        <ul className="ld-stakes">
          {STAKES.map((s) => (
            <li key={s.who}>
              <div className="ld-stake-h"><b>{s.who}</b><span className={s.built ? 'on' : ''}>{s.built ? '데모에 있어요' : '설계만 있어요'}</span></div>
              <strong>{s.get}</strong>
              <p>{s.how}</p>
            </li>
          ))}
        </ul>
        <p className="ld-cap">수치는 적지 않았어요. 아직 실제 사용자로 검증하지 않았기 때문이에요.</p>
      </section>

      {/* 6. 원칙 */}
      <section className="ld-sec" id="rules">
        <span className="ld-eyebrow">05 · 원칙</span>
        <h2>Nod가 지키는<br />11가지</h2>
        <p className="ld-cap">원칙마다 테스트가 묶여 있어요. 테스트가 하나도 없는 원칙이 생기면 배포 전 검사가 실패해요. 지금 원칙에 묶인 테스트는 {testCount}개예요.</p>
        <ol className="ld-rules">
          {RULES.map((r) => (
            <li key={r.id}>
              <div className="ld-rule-h"><span>{r.id}</span><b>{r.name.ko}</b><em>테스트 {RULE_TESTS[r.id]}개</em></div>
              <p>{r.rule.ko}</p>
              <small>화면: {r.where.ko}</small>
            </li>
          ))}
        </ol>
      </section>

      {/* 7. 만든 과정 */}
      <section className="ld-sec">
        <span className="ld-eyebrow">06 · 만든 과정</span>
        <h2>설정 화면을 지우고<br />대화로 옮겼어요</h2>
        <div className="ld-story">
          <p>처음 Nod는 쇼핑몰 옆에 에이전트 패널을 붙인 구조였어요. 시작 전에 얼마나 맡길지 3단계 중에서 고르게 했죠. 그런데 그렇게 하니 에이전트보다는 챗봇이 붙은 쇼핑몰처럼 느껴졌어요.</p>
          <p>그래서 첫 화면을 대화로 바꾸고, 맡길지는 일마다 묻기로 했어요. 판매처 비교와 가격 지켜보기 같은 엔진은 살리고 일마다 맡기는 방식에 맞게 고쳤어요. 화면은 처음부터 다시 만들었어요.</p>
          <p>요청 해석은 서버에서 Claude가 하고, 실패하면 규칙 해석기로 넘어가요. 판매처 순위는 배송비 포함 총액과 도착일, 반품 조건으로만 정해요.</p>
        </div>
      </section>

      {/* 8. 시작 */}
      <section className="ld-end">
        <h2>한번 맡겨 보세요</h2>
        <a className="ld-cta" href="#/app">대화 시작하기 <ArrowRight size={18} weight="bold" /></a>
      </section>
    </div>
  );
}
