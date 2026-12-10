export type Lang = 'ko' | 'en';
export type L = Record<Lang, string>;

export type Tool = 'search' | 'compare' | 'cart_add' | 'pay';
export type Level = 'high' | 'medium' | 'low';
export type Dial = 'always' | 'cart-only' | 'auto';

export interface PlanStep {
  id: string;
  tool: Tool;
  label: L;
}

export type ToolStatus = 'running' | 'awaiting-approval' | 'done' | 'failed';

/** 에이전트 ↔ UI 경계. UI는 이 이벤트만 구독한다. */
export type AgentEvent =
  /** by: 요청을 누가 해석했는지 (Claude 또는 규칙 파서) */
  /** say: 해석을 되말하는 한 문장 */
  | { type: 'understood'; chips: { label: L; value: L }[]; unknown: string[]; by?: 'llm' | 'rule'; say?: L }
  | { type: 'plan'; steps: PlanStep[]; requiresApproval: boolean }
  | {
      type: 'tool_call';
      id: string;
      tool: Tool;
      label: L;
      status: ToolStatus;
      note?: L;
      itemIds?: string[];
      undoable?: boolean;
      /** 담기 단계에서 고른 판매처 조건 */
      offer?: { sellerId: string; size: string; price: number; shipping: number; arriveAt: number };
    }
  | { type: 'confidence'; itemId: string; level: Level; reason?: L }
  | {
      type: 'needs_input';
      id: string;
      question: L;
      options: { id: string; label: L }[];
    }
  | {
      type: 'payment_gate';
      itemIds: string[];
      total: number;
      limit: number;
      exceeded: boolean;
      /** 사람이 이 일에 "알아서 해 줘"를 줘서 묻지 않고 결제한다 */
      auto?: boolean;
      /** 처음 동의한 금액보다 늘어난 만큼(원) */
      increase?: number;
    }
  | { type: 'result'; status: 'done' | 'failed' | 'cancelled'; summary: L; receipt?: Receipt }
  | { type: 'undo'; targetId: string; status: 'done' | 'blocked'; reason?: L };

/** 결제가 끝난 일의 영수증. 결과 카드가 그대로 보여준다. */
export interface Receipt {
  orders: { id: string; sellerId: string; total: number; arriveAt: number; productIds: string[]; commission: boolean }[];
  total: number;
  /** 같은 상품의 공식몰 가격보다 덜 낸 금액(원) */
  saved: number;
  /** 데모 적립(합계의 1%). 실제 적립률이 아니다 */
  points: number;
}

export type SizeProfile = Partial<Record<'top' | 'shoe' | 'bottom', string>>;

/** 내 스타일. 모두 비워둘 수 있다. 에이전트가 후보 순서를 정할 때 가산점으로만 쓴다(피하는 소재는 제외). */
export interface StyleProfile {
  /** 최대 3개. formal·casual·minimal·street·classic·outdoor */
  moods: string[];
  likeColors: string[];
  avoidColors: string[];
  avoidMaterials: string[];
}

export interface RunOptions {
  /** 사용자가 입력한 자연어 요청 */
  request: string;
  dial: Dial;
  /** 결제 금액 한도(원). Dial과 무관하게 초과 시 Escalation. */
  limit: number;
  /** 내 사이즈. 없는 체계는 담기 전에 묻는다. */
  sizes?: SizeProfile;
  /** 내 스타일. 요청에 같은 종류의 조건이 있으면 요청이 우선한다. */
  style?: StyleProfile;
}

/** 규칙 기반 에이전트와 (향후) LLM 에이전트가 같은 인터페이스를 구현한다. */
export interface AgentAdapter {
  start(opts: RunOptions, onEvent: (e: AgentEvent) => void): void;
  approve(): void;
  /** 제안에 "알아서 해 줘"로 답한다. 이 일의 담기와 결제(한도·조건이 그대로일 때)까지 맡긴다 */
  trust(): void;
  reject(): void;
  answer(optionId: string): void;
  undo(targetId: string): void;
  stop(): void;
}
