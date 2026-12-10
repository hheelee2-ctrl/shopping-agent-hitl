import { useEffect, useState } from 'react';
import { ArrowCounterClockwise, CaretDown, CaretUp, Check, DotsThree, MagnifyingGlass, X } from '@phosphor-icons/react';
import type { Receipt } from '../engine/types';
import { DEMO_POINT_RATE } from '../agent/receipt';
import type { ConsoleState } from '../state/console';
import { photoUrl } from '../store/photos';
import { arrivalLabel, sellerOf } from '../store/sellers';
import { clockOf, trackOf } from '../store/tracking';
import type { Store } from '../store/store';
import { elapsed, liveLine, STATUS_KO, statusOf, type Task } from './model';
import type { Suggestion } from './suggest';
import type { Nod, WatchState } from './useNod';

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

function Thumb({ id, size = 56 }: { id: string; size?: number }) {
  return <img className="thumb" src={photoUrl(id, size * 3) ?? ''} alt="" width={size} height={Math.round((size * 4) / 3)} loading="lazy" decoding="async" />;
}

/** Nod의 살아 있는 표시: 일하는 동안 라임 점이 숨 쉰다 */
export function Pulse({ busy, size = 10 }: { busy: boolean; size?: number }) {
  return <span className={`pulse${busy ? ' busy' : ''}`} style={{ width: size, height: size }} aria-hidden />;
}

function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [on]);
  return now;
}

/* ── 작업 카드: 맡긴 일 하나. 상태, 경과 시간, 지금 하는 일 한 줄. 누르면 진행 내역 ── */
export function TaskCard({ task, nod }: { task: Task; nod: Nod }) {
  const c = task.console;
  const st = statusOf(c);
  const live = st === 'working' || st === 'mine';
  const now = useNow(live);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const paid = c.log.some((l) => l.tool === 'pay' && l.status === 'done');
  const steps = c.log.filter((l) => l.tool !== 'pay' || l.id === 't-pay-auth');
  return (
    <section className={`card task st-${st}`} aria-label="작업">
      <header className="task-h">
        <Pulse busy={st === 'working'} />
        <div className="task-t">
          <b>{task.request}</b>
          <span className="task-live">{liveLine(c)}</span>
        </div>
        <span className="task-meta num">{STATUS_KO[st]} · {elapsed((task.endedAt ?? now) - task.startedAt)}</span>
        {live && (
          <div className="task-menu">
            <button type="button" className="icon-btn" aria-label="작업 메뉴" aria-expanded={menu} onClick={() => setMenu((m) => !m)}><DotsThree size={20} weight="bold" /></button>
            {menu && (
              <div className="menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setMenu(false); nod.cancel(task.id); }}>작업 취소</button>
              </div>
            )}
          </div>
        )}
      </header>
      {steps.length > 0 && (
        <button type="button" className="task-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          진행 내역 {steps.length}단계 {open ? <CaretUp size={14} /> : <CaretDown size={14} />}
        </button>
      )}
      {open && (
        <ol className="steps">
          {steps.map((l) => (
            <li key={l.id} className={`step s-${l.undone ? 'undone' : l.status}`}>
              <span className="step-ic" aria-hidden>{l.status === 'done' && !l.undone ? <Check size={12} weight="bold" /> : l.status === 'failed' ? <X size={12} weight="bold" /> : <i />}</span>
              <span className="step-t">
                <span>{l.label.ko}{l.undone ? ' (되돌림)' : ''}</span>
                {l.note && <small>{l.note.ko}</small>}
                {l.undoBlocked && <small className="warn">{l.undoBlocked.ko}</small>}
              </span>
              {l.undoable && !l.undone && !paid && (
                <button type="button" className="link" onClick={() => nod.undo(task.id, l.id)}><ArrowCounterClockwise size={13} /> 되돌리기</button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ── 묻는 카드. 지금 열린 질문이면 버튼이 살아 있다 ── */
export function AskCard({ task, k, nod, store, limit }: { task: Task; k: string; nod: Nod; store: Store; limit: number }) {
  const c = task.console;
  const live = task.asked === k;
  if (k === 'plan') return <Proposal c={c} live={live} limit={limit} onTrust={() => nod.act(task.id, 'trust', '알아서 해 줘')} onPick={() => nod.act(task.id, 'approve', '내가 고를게')} onNo={() => nod.act(task.id, 'reject', '그만둘게')} />;
  if (k.startsWith('cart:')) {
    const line = c.log.find((l) => `cart:${l.id}` === k);
    const pid = line?.itemIds?.[0];
    const p = pid ? store.getProduct(pid) : undefined;
    return (
      <section className={`card ask${live ? ' live' : ' past'}`}>
        <p className="ask-q">이걸 담을까요?</p>
        {p && (
          <div className="prod">
            <Thumb id={p.id} />
            <div>
              <b>{p.name.ko}</b>
              <span>{line?.offer ? `${sellerOf(line.offer.sellerId).name.ko} · ${line.offer.size === 'FREE' ? '' : `${line.offer.size} · `}${won(line.offer.price)}` : p.brand}</span>
              {line?.note && <small>{line.note.ko}</small>}
            </div>
          </div>
        )}
        {live && (
          <div className="btns">
            <button type="button" className="btn primary" onClick={() => nod.act(task.id, 'approve', '담아 줘')}>담아 줘</button>
            <button type="button" className="btn" onClick={() => nod.act(task.id, 'reject', '다른 걸로')}>다른 걸로</button>
          </div>
        )}
      </section>
    );
  }
  if (k.startsWith('q:')) {
    const q = c.question && `q:${c.question.id}` === k ? c.question : null;
    const past = c.feed.find((f) => f.k === 'decided' && f.kind === 'question' && f.q && !live);
    const text = q?.question.ko ?? (past && past.k === 'decided' ? past.q?.ko : undefined) ?? '여쭤본 게 있었어요';
    const opts = live && q ? q.options : [];
    const products = opts.filter((o) => store.getProduct(o.id));
    const rest = opts.filter((o) => !store.getProduct(o.id));
    return (
      <section className={`card ask${live ? ' live' : ' past'}`}>
        <p className="ask-q">{text}</p>
        {products.length > 0 && (
          <div className="picks">
            {products.map((o) => {
              const p = store.getProduct(o.id)!;
              const conf = c.confidence[o.id];
              return (
                <button type="button" key={o.id} className="pick" onClick={() => nod.act(task.id, { option: o.id }, `${p.name.ko}로 할게`)}>
                  <Thumb id={p.id} size={96} />
                  <b>{p.name.ko}</b>
                  <span className="num">{won(p.price)}부터</span>
                  {conf?.reason && <small>{conf.reason.ko}</small>}
                </button>
              );
            })}
          </div>
        )}
        {rest.length > 0 && (
          <div className="chips">
            {rest.map((o) => <button type="button" key={o.id} className="chip-btn" onClick={() => nod.act(task.id, { option: o.id }, o.label.ko)}>{o.label.ko}</button>)}
          </div>
        )}
      </section>
    );
  }
  if (k.startsWith('pay:')) return <PayCard task={task} live={live} nod={nod} store={store} />;
  return null;
}

function Proposal({ c, live, limit, onTrust, onPick, onNo }: { c: ConsoleState; live: boolean; limit: number; onTrust: () => void; onPick: () => void; onNo: () => void }) {
  const chips = c.understood?.chips ?? [];
  const trusted = c.feed.some((f) => f.k === 'decided' && f.kind === 'plan' && f.trust);
  return (
    <section className={`card ask proposal${live ? ' live' : ' past'}`}>
      <p className="ask-q">이렇게 할게요</p>
      {chips.length > 0 && <div className="chips static">{chips.map((x, i) => <span key={i} className="chip"><i>{x.label.ko}</i>{x.value.ko}</span>)}</div>}
      <ul className="plan">
        <li>조건에 맞는 상품을 찾아 비교하고 하나 골라요</li>
        <li>판매처마다 배송비까지 더해 가장 덜 드는 곳에서 사요</li>
        <li>합계가 한도 {won(limit)}을 넘거나, 가격이 오르면 결제 전에 다시 여쭤봐요</li>
      </ul>
      {live ? (
        <>
          <p className="ask-sub">알아서 할까요? "알아서 해 줘"라고 하시면 결제까지 끝내고 결과만 알려 드려요.</p>
          <div className="btns">
            <button type="button" className="btn primary" onClick={onTrust}>알아서 해 줘</button>
            <button type="button" className="btn" onClick={onPick}>내가 고를게</button>
            <button type="button" className="btn ghost" onClick={onNo}>그만둘게</button>
          </div>
        </>
      ) : (
        trusted && <p className="ask-sub">결제까지 맡기셨어요.</p>
      )}
    </section>
  );
}

function PayCard({ task, live, nod, store }: { task: Task; live: boolean; nod: Nod; store: Store }) {
  const p = task.console.payment;
  const cart = store.getState().cart.filter((l) => p?.itemIds.includes(l.productId));
  if (!p) return <section className="card ask past"><p className="ask-q">결제를 여쭤봤어요</p></section>;
  return (
    <section className={`card ask pay${live ? ' live' : ' past'}`}>
      <p className="ask-q">{p.exceeded ? '한도를 넘어요. 그래도 결제할까요?' : p.increase ? '금액이 늘었어요. 결제할까요?' : '결제할까요?'}</p>
      <ul className="lines">
        {cart.map((l) => {
          const prod = store.getProduct(l.productId);
          return (
            <li key={l.productId}>
              <Thumb id={l.productId} size={40} />
              <span>{prod?.name.ko}{l.size !== 'FREE' ? ` ${l.size}` : ''}<small>{sellerOf(l.sellerId).name.ko}</small></span>
              <b className="num">{won(l.priceAtAdd * l.qty)}</b>
            </li>
          );
        })}
      </ul>
      <div className="sum"><span>배송비 포함 합계</span><b className="num">{won(p.total)}</b></div>
      {p.increase ? <p className="delta">처음 맡기실 때보다 <b className="num">{won(p.increase)}</b> 늘었어요. 늘어난 금액은 다시 여쭤봐요.</p> : null}
      {p.exceeded && <p className="delta">결제 한도 {won(p.limit)}보다 <b className="num">{won(p.total - p.limit)}</b> 많아요.</p>}
      <p className="demo-note">데모 결제예요. 실제 돈은 나가지 않아요.</p>
      {live && (
        <div className="btns">
          <button type="button" className="btn primary" onClick={() => nod.act(task.id, 'approve', `${won(p.total)} 결제해 줘`)}>결제해 줘</button>
          <button type="button" className="btn" onClick={() => nod.act(task.id, 'reject', '결제는 그만둘게')}>그만둘게</button>
        </div>
      )}
    </section>
  );
}

/* ── 결과 카드 ── */
export function ResultCard({ task, store }: { task: Task; store: Store }) {
  const r = task.console.result;
  if (!r) return null;
  if (r.status === 'done' && r.receipt) return <ReceiptCard receipt={r.receipt} store={store} title="주문 완료" />;
  return <div className="bubble nod">{r.summary.ko}</div>;
}

export function ReceiptCard({ receipt, store, title }: { receipt: Receipt; store: Store; title: string }) {
  const now = store.now();
  const fee = receipt.orders.some((o) => o.commission);
  return (
    <section className="card receipt" aria-label={title}>
      <p className="ask-q"><span className="ok-ic" aria-hidden><Check size={12} weight="bold" /></span>{title}</p>
      {receipt.orders.map((o) => (
        <div key={o.id} className="order">
          <div className="order-ph">{o.productIds.slice(0, 3).map((id) => <Thumb key={id} id={id} size={48} />)}</div>
          <dl>
            <div><dt>판매처</dt><dd>{sellerOf(o.sellerId).name.ko}</dd></div>
            <div><dt>상품</dt><dd>{o.productIds.map((id) => store.getProduct(id)?.name.ko).join(', ')}</dd></div>
            <div><dt>도착 예정</dt><dd>{arrivalLabel(o.arriveAt, now).ko}</dd></div>
            <div><dt>주문번호</dt><dd className="num">{o.id}</dd></div>
          </dl>
          <Track store={store} orderId={o.id} />
        </div>
      ))}
      <div className="sum"><span>총 결제</span><b className="num">{won(receipt.total)}</b></div>
      <ul className="gains">
        {receipt.saved > 0 && <li><b className="num">{won(receipt.saved)}</b> 공식몰 가격보다 덜 냈어요</li>}
        <li><b className="num">{won(receipt.points)}</b> 적립했어요 <small>데모 적립 {Math.round(DEMO_POINT_RATE * 100)}%</small></li>
      </ul>
      {fee && <p className="fee-note">이 판매처는 주문이 끝나면 Nod에 수수료를 내요. 추천 순서에는 쓰지 않아요.</p>}
    </section>
  );
}

/** 배송 조회. 실제로는 하루 넘게 걸리는 배송을 시연용으로 몇 분 안에 압축해 보여 준다 */
function Track({ store, orderId }: { store: Store; orderId: string }) {
  const [open, setOpen] = useState(false);
  const now = useNow(open);
  const order = store.getState().orders.find((x) => x.id === orderId);
  if (!order) return null;
  const t = trackOf(order, clockOf(order, now));
  return (
    <div className="track">
      <button type="button" className="task-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        배송 조회 {open ? <CaretUp size={14} /> : <CaretDown size={14} />}
      </button>
      {open && (
        <>
          <p className="track-h">{t.carrier.ko}{t.invoice ? <> · <span className="num">{t.invoice}</span></> : ' · 출고 전이라 운송장 번호가 아직 없어요'}</p>
          <ol className="steps">
            {t.events.map((e, i) => (
              <li key={i} className={`step s-${e.done ? 'done' : 'pending'}`}>
                <span className="step-ic" aria-hidden>{e.done ? <Check size={12} weight="bold" /> : <i />}</span>
                <span className="step-t"><span>{e.label.ko}</span><small>{e.place.ko}</small></span>
              </li>
            ))}
          </ol>
          <p className="demo-note">시연용 배송이라 몇 분 안에 도착까지 진행돼요.</p>
        </>
      )}
    </div>
  );
}

/* ── 지켜보기 카드 ── */
export function WatchCard({ s, latest, nod, store }: { s: WatchState; latest: boolean; nod: Nod; store: Store }) {
  const p = store.getProduct(s.w.productId);
  const busy = s.status === 'watching';
  return (
    <section className={`card watch w-${s.status}`}>
      <div className="prod">
        {p && <Thumb id={p.id} />}
        <div>
          <b>{p?.name.ko}{s.w.size !== 'FREE' ? ` ${s.w.size}` : ''}</b>
          <span className="num">목표 배송비 포함 {won(s.w.maxTotal)} 이하</span>
          {latest && <small><Pulse busy={busy} size={7} /> {s.status === 'watching' ? `${s.day}일째 지켜보는 중${s.best ? ` · 지금 최저 ${won(s.best)}` : ''}` : s.status === 'asked' ? '조건이 맞았어요' : s.status === 'bought' ? '샀어요' : '지켜보기 끝'}</small>}
        </div>
      </div>
      {latest && s.status === 'asked' && (
        <div className="btns">
          <button type="button" className="btn primary" onClick={() => nod.buyWatched(s.w.id)}>알아서 사 줘</button>
          <button type="button" className="btn" onClick={() => nod.stopWatch(s.w.id)}>그만 지켜봐</button>
        </div>
      )}
      {latest && s.status === 'watching' && (
        <div className="btns"><button type="button" className="btn ghost" onClick={() => nod.stopWatch(s.w.id)}>그만 지켜봐</button></div>
      )}
    </section>
  );
}

/* ── 먼저 건네는 제안 ── */
export function SuggestCards({ items, nod, onPicked }: { items: Suggestion[]; nod: Nod; onPicked?: () => void }) {
  return (
    <div className="suggests" role="list">
      {items.map((s) => (
        <button
          type="button" role="listitem" key={s.id} className="suggest"
          onClick={() => { if (s.kind === 'ask') nod.send(s.request); else nod.watch(s.productId, s.size); onPicked?.(); }}
        >
          {s.kind === 'watch' ? <Thumb id={s.productId} size={40} /> : <span className="suggest-ic" aria-hidden><MagnifyingGlass size={18} /></span>}
          <b>{s.title}</b>
          <span>{s.body}</span>
          <em>{s.kind === 'watch' ? '지켜봐 줘' : '이거 해 줘'}</em>
        </button>
      ))}
    </div>
  );
}
