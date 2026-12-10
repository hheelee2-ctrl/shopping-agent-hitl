import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RuleAgent } from '../agent/agent';
import { llmInterpreter } from '../agent/interpret';
import { receiptOf } from '../agent/receipt';
import { checkWatch, defaultTarget, describe as describeWatch, scriptedDay, type Watch } from '../agent/watch';
import type { AgentEvent, Receipt, SizeProfile, StyleProfile } from '../engine/types';
import { simulatedGateway, tossGateway, type PaymentGateway } from '../pay/gateway';
import { initialState, reduce, type Choice } from '../state/console';
import { createMarket } from '../store/market';
import { sellerOf } from '../store/sellers';
import { createStore } from '../store/store';
import { askKey, statusOf, type Msg, type Task } from './model';
import { openingSuggestions } from './suggest';
import { raisePriceOnAdd, testModeOf } from './testMode';

export type WatchStatus = 'watching' | 'asked' | 'bought' | 'ended';
export interface WatchState {
  w: Watch;
  day: number;
  status: WatchStatus;
  startedAt: number;
  /** 지금 가장 낮은 배송비 포함 총액(조건 안) */
  best: number | null;
  last: string;
  offer?: { sellerId: string; total: number };
}

export interface Profile {
  sizes: SizeProfile;
  style: StyleProfile;
  /** 결제 한도(원). "알아서"를 받아도 이걸 넘으면 다시 묻는다(R3) */
  limit: number;
}

/** 시연용 하루 길이. 지켜보기는 사람이 자리에 없을 때의 일이라 시계를 빠르게 돌린다 */
const DAY_MS = 2600;
let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(++seq).toString(36)}`;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/**
 * Nod 한 명. 대화방 하나, 동시에 여러 일을 맡을 수 있다(일마다 에이전트 하나).
 * 결제는 실제 돈이 나가지 않는다. 사람이 결제 확인 카드에서 누른 결제는 토스 테스트 결제창으로 받고
 * (키가 없는 배포면 게이트웨이가 시뮬레이션으로 넘어간다), "알아서"로 맡긴 결제는 누르는 순간이 없어
 * 팝업을 열 수 없으므로 시뮬레이션으로 한다.
 */
export function useNod(profile: Profile) {
  const store = useMemo(() => createStore(), []);
  const market = useMemo(() => createMarket(store), [store]);
  const interpreter = useMemo(() => llmInterpreter(), []);
  const agents = useRef(new Map<string, RuleAgent>());
  // 이번 결제를 사람이 누르지 않고 진행하는 일(결제 확인 카드 없이 자동 결제). 사람이 누른 결제만 결제창을 연다
  const autoPay = useRef(new Set<string>());
  const toss = useMemo(() => tossGateway({ lang: () => 'ko' }), []);
  const gatewayFor = useCallback((taskId: string): PaymentGateway => ({
    charge: (r) => (autoPay.current.has(taskId) ? simulatedGateway : toss).charge(r),
  }), [toss]);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [thread, setThread] = useState<Msg[]>(() => [
    { k: 'nod', id: 'hello', text: '안녕하세요, Nod예요. 필요한 옷을 말해 주시면 찾아서 대신 사 드려요. 결제는 언제나 여쭤보고 해요.' },
    { k: 'suggest', id: 'opening', items: openingSuggestions(store, profile.sizes) },
  ]);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [watches, setWatches] = useState<Record<string, WatchState>>({});
  const watchRef = useRef(watches);
  watchRef.current = watches;
  const [receipts, setReceipts] = useState<Receipt[]>([]);

  const push = useCallback((...m: Msg[]) => setThread((t) => [...t, ...m]), []);
  const say = useCallback((text: string) => push({ k: 'nod', id: uid('n'), text }), [push]);

  // 다른 구매자와 브랜드도 움직인다. 맡긴 일이 도는 동안 가격·재고가 바뀔 수 있다(R4)
  // 사용자 테스트(?test=price-up)에서는 무작위 시장을 멈추고, 담는 순간 가격을 한 번 올린다
  useEffect(() => {
    if (testModeOf(location.search) === 'price-up') return raisePriceOnAdd(store);
    market.start();
    return () => market.stop();
  }, [market, store]);
  useEffect(() => () => { agents.current.forEach((a) => a.stop()); }, []);

  // 작업 상태는 ref에 두고 화면용 state로 복사한다. 이벤트에 따라 대화에 카드를 붙이는 부수 효과를 updater 밖에서 하려고.
  const tasksRef = useRef<Record<string, Task>>({});
  const putTask = useCallback((t: Task) => {
    tasksRef.current = { ...tasksRef.current, [t.id]: t };
    setTasks(tasksRef.current);
  }, []);

  const onEvent = useCallback((taskId: string, e: AgentEvent) => {
    const cur = tasksRef.current[taskId];
    if (!cur) return;
    if (e.type === 'payment_gate') {
      if (e.auto) autoPay.current.add(taskId);
      else autoPay.current.delete(taskId);
    }
    const console = reduce(cur.console, { type: 'event', event: e });
    let next: Task = { ...cur, console, ...(e.type === 'result' ? { endedAt: Date.now() } : {}) };
    const key = askKey(console);
    if (key && key !== cur.asked) {
      next = { ...next, asked: key };
      push({ k: 'ask', id: uid('a'), taskId, key });
    }
    if (!key && cur.asked && e.type !== 'result') next = { ...next, asked: undefined };
    putTask(next);
    if (e.type === 'result') {
      if (e.status === 'done' && e.receipt) {
        const r = e.receipt;
        setReceipts((rs) => [...rs, r]);
      }
      push({ k: 'result', id: uid('r'), taskId });
    }
  }, [push, putTask]);

  /** 말로 맡기기. 언제나 제안에서 멈추고 맡길지 묻는다(R2) */
  const send = useCallback((text: string) => {
    const req = text.trim();
    if (!req) return;
    const id = uid('t');
    const agent = new RuleAgent(store, undefined, interpreter, gatewayFor(id));
    agents.current.set(id, agent);
    putTask({ id, request: req, startedAt: Date.now(), console: reduce(initialState, { type: 'start' }) });
    push({ k: 'me', id: uid('m'), text: req }, { k: 'task', id: uid('k'), taskId: id });
    const { sizes, style, limit } = profileRef.current;
    agent.start({ request: req, dial: 'always', limit, sizes, style }, (e) => onEvent(id, e));
  }, [store, interpreter, push, onEvent, putTask, gatewayFor]);

  /** 카드의 버튼. 누른 내용은 내 말풍선으로 남긴다 */
  const act = useCallback((taskId: string, choice: Choice, said: string) => {
    const agent = agents.current.get(taskId);
    const cur = tasksRef.current[taskId];
    if (!agent || !cur) return;
    putTask({ ...cur, asked: undefined, console: reduce(cur.console, { type: 'user_ack', choice }) });
    push({ k: 'me', id: uid('m'), text: said });
    if (choice === 'trust') agent.trust();
    else if (choice === 'approve' || choice === 'review') agent.approve();
    else if (choice === 'reject') agent.reject();
    else agent.answer(choice.option);
  }, [push, putTask]);

  const cancel = useCallback((taskId: string) => {
    const cur = tasksRef.current[taskId];
    if (!cur || ['done', 'failed', 'cancelled'].includes(statusOf(cur.console))) return;
    agents.current.get(taskId)?.stop();
    const console = reduce(cur.console, { type: 'event', event: { type: 'result', status: 'cancelled', summary: { ko: '작업을 취소했어요. 결제 전에 멈춰서 주문은 없어요.', en: 'Cancelled before payment.' } } });
    putTask({ ...cur, console, endedAt: Date.now(), asked: undefined });
    push({ k: 'me', id: uid('m'), text: '이 작업 취소해 줘' }, { k: 'nod', id: uid('n'), text: '취소했어요. 같은 일을 방법을 바꿔 다시 하지는 않아요. 다시 하려면 새로 말씀해 주세요.' });
  }, [push, putTask]);

  const undo = useCallback((taskId: string, lineId: string) => {
    const agent = agents.current.get(taskId);
    if (!agent) return;
    agent.undo(lineId);
  }, []);

  // ── 가격 지켜보기: Nod가 먼저 말을 거는 일 ──
  const watch = useCallback((productId: string, size: string) => {
    const p = store.getProduct(productId);
    if (!p) return;
    const id = uid('w');
    const w: Watch = { id, productId, size, maxTotal: defaultTarget(store, productId, size), days: 7, preapproved: false };
    setWatches((all) => ({ ...all, [id]: { w, day: 0, status: 'watching', startedAt: Date.now(), best: null, last: '' } }));
    push(
      { k: 'me', id: uid('m'), text: `${p.name.ko} ${size === 'FREE' ? '' : size} 가격 내리면 알려 줘`.replace(/\s+/g, ' ').trim() },
      { k: 'nod', id: uid('n'), text: `지켜볼게요. 배송비 포함 ${won(w.maxTotal)} 이하로 내려오면 바로 말씀드릴게요. 그때 살지는 그때 여쭤볼게요.` },
      { k: 'watch', id: uid('k'), watchId: id },
    );
  }, [store, push]);

  const tickWatch = useCallback((id: string) => {
    const cur = watchRef.current[id];
    if (!cur || cur.status !== 'watching') return;
    const day = cur.day + 1;
    scriptedDay(store, cur.w, day);
    const v = checkWatch(cur.w, store, day);
    const p = store.getProduct(cur.w.productId);
    const name = p?.name.ko ?? '';
    let next: WatchState = { ...cur, day, last: describeWatch(v, cur.w, day).ko };
    if (v.kind === 'wait') next = { ...next, best: v.best };
    if (v.kind === 'hold' && cur.last.indexOf('사지 않았어요') === -1) {
      say(`${name} 가격이 ${sellerOf(v.sellerId).name.ko}에서 ${won(v.price)}까지 내려왔어요. 그런데 ${v.misses.includes('size') ? `${cur.w.size} 사이즈가 품절이라` : '조건이 맞지 않아'} 그냥 두었어요. 계속 지켜볼게요.`);
    }
    if (v.kind === 'match') {
      next = { ...next, status: 'asked', best: v.total, offer: { sellerId: v.sellerId, total: v.total } };
      push(
        { k: 'nod', id: uid('n'), text: `${name}, ${sellerOf(v.sellerId).name.ko}에서 배송비 포함 ${won(v.total)}으로 내려왔어요. ${cur.w.size === 'FREE' ? '재고도' : `${cur.w.size} 사이즈 재고도`} 있어요. 알아서 살까요?` },
        { k: 'watch', id: uid('k'), watchId: id },
      );
    }
    if (v.kind === 'expired') { next = { ...next, status: 'ended' }; say(`${name} 지켜보기를 끝냈어요. 기간 안에 조건이 맞지 않아 사지 않았어요.`); }
    setWatches((all) => ({ ...all, [id]: next }));
  }, [store, say, push]);

  useEffect(() => {
    const live = Object.values(watches).filter((s) => s.status === 'watching');
    if (!live.length) return;
    const timer = window.setInterval(() => live.forEach((s) => tickWatch(s.w.id)), DAY_MS);
    return () => window.clearInterval(timer);
  }, [watches, tickWatch]);

  /** 지켜보던 상품을 사람이 "사 줘"라고 답했을 때. 묻는 사이 조건이 바뀌었으면 사지 않는다(R4) */
  const buyWatched = useCallback((id: string) => {
    const cur = watchRef.current[id];
    if (!cur || cur.status !== 'asked') return;
    push({ k: 'me', id: uid('m'), text: '응, 알아서 사 줘' });
    const v = checkWatch(cur.w, store, cur.day);
    const p = store.getProduct(cur.w.productId);
    const order = v.kind === 'match' ? store.buyNow(cur.w.productId, cur.w.size, v.sellerId, 'agent', cur.w.id) : null;
    if (!order) {
      setWatches((all) => ({ ...all, [id]: { ...cur, status: 'watching' } }));
      say('여쭤보는 사이 가격이나 재고가 바뀌어서 사지 않았어요. 다시 내려오면 말씀드릴게요.');
      return;
    }
    const receipt = receiptOf([order], store);
    setReceipts((rs) => [...rs, receipt]);
    setWatches((all) => ({ ...all, [id]: { ...cur, status: 'bought' } }));
    push({ k: 'receipt', id: uid('r'), receipt, title: p?.name.ko ?? '주문' });
  }, [store, push, say]);

  const stopWatch = useCallback((id: string) => {
    const cur = watchRef.current[id];
    if (!cur || cur.status === 'bought' || cur.status === 'ended') return;
    setWatches((all) => ({ ...all, [id]: { ...cur, status: 'ended' } }));
    push({ k: 'me', id: uid('m'), text: '그만 지켜봐도 돼' }, { k: 'nod', id: uid('n'), text: '지켜보기를 멈췄어요. 아무것도 사지 않았어요.' });
  }, [push]);

  return { store, thread, tasks, watches, receipts, send, act, cancel, undo, watch, buyWatched, stopWatch };
}

export type Nod = ReturnType<typeof useNod>;
