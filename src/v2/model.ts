import type { Receipt } from '../engine/types';
import type { ConsoleState } from '../state/console';
import type { Suggestion } from './suggest';

/** 대화방 한 줄. 대화방은 하나뿐이고, 맡긴 일은 작업 카드로 이 안에 남는다. */
export type Msg =
  | { k: 'me'; id: string; text: string }
  | { k: 'nod'; id: string; text: string }
  | { k: 'task'; id: string; taskId: string }
  | { k: 'suggest'; id: string; items: Suggestion[] }
  | { k: 'watch'; id: string; watchId: string }
  | { k: 'receipt'; id: string; receipt: Receipt; title: string }
  /** 이 일에서 사람에게 묻는 카드. 지금도 그 질문이 열려 있으면 버튼이 살아 있고, 지나갔으면 질문만 남는다 */
  | { k: 'ask'; id: string; taskId: string; key: string }
  | { k: 'result'; id: string; taskId: string };

export interface Task {
  id: string;
  request: string;
  startedAt: number;
  endedAt?: number;
  console: ConsoleState;
  /** 마지막으로 대화에 붙인 질문 카드의 key */
  asked?: string;
}

/** 지금 사람에게 묻고 있는 것의 key. 없으면 null */
export function askKey(c: ConsoleState): string | null {
  if (c.phase === 'awaiting-approval') {
    const cart = c.log.find((l) => l.tool === 'cart_add' && l.status === 'awaiting-approval');
    return cart ? `cart:${cart.id}` : 'plan';
  }
  if (c.phase === 'needs-input' && c.question) return `q:${c.question.id}`;
  if (c.phase === 'payment-gate' && c.payment && !c.payment.auto) return `pay:${c.payment.total}`;
  return null;
}

/** 한 일 목록과 작업 카드가 쓰는 상태. 내 차례(mine)는 사람이 답해야 다음으로 간다. */
export type TaskStatus = 'working' | 'mine' | 'done' | 'failed' | 'cancelled';

export function statusOf(c: ConsoleState): TaskStatus {
  switch (c.phase) {
    case 'idle':
    case 'planning':
    case 'executing':
      return 'working';
    case 'payment-gate':
      return c.payment?.auto ? 'working' : 'mine';
    case 'awaiting-approval':
    case 'needs-input':
      return 'mine';
    case 'done':
    case 'undone':
      return 'done';
    case 'failed':
      return 'failed';
    case 'cancelled':
      return 'cancelled';
  }
}

export const STATUS_KO: Record<TaskStatus, string> = {
  working: '작업 중',
  mine: '내 차례',
  done: '완료',
  failed: '실패',
  cancelled: '취소됨',
};

/** 지금 하는 일 한 줄. 작업 카드와 화면 위 상태 줄이 같이 쓴다. */
export function liveLine(c: ConsoleState): string {
  const s = statusOf(c);
  if (s === 'done') return c.result?.summary.ko ?? '끝났어요';
  if (s === 'failed' || s === 'cancelled') return c.result?.summary.ko ?? '멈췄어요';
  if (c.phase === 'awaiting-approval') return c.log.some((l) => l.status === 'awaiting-approval') ? '담을지 여쭤보는 중' : '맡길지 여쭤보는 중';
  if (c.phase === 'needs-input') return '고르실 걸 기다리는 중';
  if (c.phase === 'payment-gate') return c.payment?.auto ? '결제하는 중' : '결제 확인을 기다리는 중';
  const running = [...c.log].reverse().find((l) => l.status === 'running');
  if (running) return `${running.label.ko} 중…`.replace(/ 중… 중…$/, ' 중…');
  const done = [...c.log].reverse().find((l) => l.status === 'done');
  return done ? done.label.ko : '요청을 읽는 중…';
}

/** 경과 시간 m:ss */
export const elapsed = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** 오늘·어제·그 전 날짜로 묶을 때의 머리말 */
export function dayLabel(at: number, now: number): string {
  const d = (x: number) => new Date(x).setHours(0, 0, 0, 0);
  const diff = Math.round((d(now) - d(at)) / 86400000);
  if (diff === 0) return '오늘';
  if (diff === 1) return '어제';
  const t = new Date(at);
  return `${t.getMonth() + 1}월 ${t.getDate()}일`;
}

/** 내가 받은 것: 영수증을 모은다 */
export function benefitsOf(receipts: Receipt[]) {
  return {
    orders: receipts.reduce((a, r) => a + r.orders.length, 0),
    spent: receipts.reduce((a, r) => a + r.total, 0),
    saved: receipts.reduce((a, r) => a + r.saved, 0),
    points: receipts.reduce((a, r) => a + r.points, 0),
  };
}
