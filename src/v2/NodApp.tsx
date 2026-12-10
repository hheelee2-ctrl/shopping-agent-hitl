import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ChatCircle, Compass, ListChecks, User } from '@phosphor-icons/react';
import { DEFAULT_PROFILE } from '../store/catalog';
import { CATEGORY_L } from '../store/labels';
import { photoUrl } from '../store/photos';
import { SIZE_COMMON, type Category, type Product } from '../store/types';
import { loadSizes, loadStyle, saveSizes } from './profile';
import { AskCard, Pulse, ReceiptCard, ResultCard, SuggestCards, TaskCard, WatchCard } from './Cards';
import { benefitsOf, dayLabel, liveLine, STATUS_KO, statusOf } from './model';
import { openingSuggestions } from './suggest';
import { useNod, type Nod } from './useNod';
import './nod.css';

type Tab = 'chat' | 'browse' | 'tasks' | 'me';
const TABS: { id: Tab; label: string; Icon: typeof ChatCircle }[] = [
  { id: 'chat', label: '대화', Icon: ChatCircle },
  { id: 'browse', label: '둘러보기', Icon: Compass },
  { id: 'tasks', label: '한 일', Icon: ListChecks },
  { id: 'me', label: '나', Icon: User },
];
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
const DEFAULT_LIMIT = 300000;

/** 모바일 전용 앱. 넓은 화면에서도 폰 폭의 한 단으로 가운데에 둔다. */
export default function NodApp() {
  const [sizes, setSizes] = useState(loadSizes);
  useEffect(() => { saveSizes(sizes); }, [sizes]);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const style = useMemo(loadStyle, []);
  const nod = useNod({ sizes, style, limit });
  const [tab, setTab] = useState<Tab>('chat');

  const tasks = Object.values(nod.tasks);
  const mine = tasks.filter((t) => statusOf(t.console) === 'mine').length + Object.values(nod.watches).filter((w) => w.status === 'asked').length;

  return (
    <div className="nod-app">
      <main className="nod-body">
        {tab === 'chat' && <Chat nod={nod} limit={limit} />}
        {tab === 'browse' && <Browse nod={nod} sizes={sizes} onGo={() => setTab('chat')} />}
        {tab === 'tasks' && <Tasks nod={nod} onGo={() => setTab('chat')} />}
        {tab === 'me' && <Me nod={nod} sizes={sizes} onSizes={setSizes} limit={limit} onLimit={setLimit} />}
      </main>
      <nav className="tabbar" aria-label="화면">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" className="tab" aria-current={tab === id ? 'page' : undefined} aria-label={label} onClick={() => setTab(id)}>
            <Icon size={24} weight={tab === id ? 'fill' : 'regular'} />
            {id === 'tasks' && mine > 0 && <span className="badge num" aria-label={`내 차례 ${mine}개`}>{mine}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}

/* ── 대화 ── */
function Chat({ nod, limit }: { nod: Nod; limit: number }) {
  const [text, setText] = useState('');
  const tasks = Object.values(nod.tasks);
  const working = tasks.filter((t) => statusOf(t.console) === 'working');
  const waiting = [...tasks.filter((t) => statusOf(t.console) === 'mine'), ...Object.values(nod.watches).filter((w) => w.status === 'asked')];
  const watching = Object.values(nod.watches).filter((w) => w.status === 'watching').length;
  const status = working.length
    ? liveLine(working[working.length - 1].console)
    : waiting.length ? '답을 기다리는 중'
    : watching ? `가격 ${watching}개 지켜보는 중`
    : '말씀하시면 바로 시작해요';
  // 마지막으로 붙은 지켜보기 카드만 버튼을 보인다
  const lastWatchMsg = useMemo(() => {
    const m = new Map<string, string>();
    for (const x of nod.thread) if (x.k === 'watch') m.set(x.watchId, x.id);
    return m;
  }, [nod.thread]);

  // 새 카드가 붙으면 맨 아래로. 카드가 그려진 뒤에 내려야 끝까지 간다
  useEffect(() => {
    const id = requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }));
    return () => cancelAnimationFrame(id);
  }, [nod.thread.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    nod.send(text);
    setText('');
  };

  return (
    <section className="chat" aria-label="대화">
      <header className="chat-h">
        <Pulse busy={working.length > 0 || watching > 0} size={12} />
        <div>
          <b>Nod</b>
          <span aria-live="polite">{status}</span>
        </div>
        <a className="chat-about" href="#/">소개</a>
      </header>
      <div className="thread" role="log" aria-live="polite">
        {nod.thread.map((m) => {
          switch (m.k) {
            case 'me': return <div key={m.id} className="bubble me">{m.text}</div>;
            case 'nod': return <div key={m.id} className="bubble nod">{m.text}</div>;
            case 'suggest': return <SuggestCards key={m.id} items={m.items} nod={nod} />;
            case 'task': { const t = nod.tasks[m.taskId]; return t ? <TaskCard key={m.id} task={t} nod={nod} /> : null; }
            case 'ask': { const t = nod.tasks[m.taskId]; return t ? <AskCard key={m.id} task={t} k={m.key} nod={nod} store={nod.store} limit={limit} /> : null; }
            case 'result': { const t = nod.tasks[m.taskId]; return t ? <ResultCard key={m.id} task={t} store={nod.store} /> : null; }
            case 'watch': { const s = nod.watches[m.watchId]; return s ? <WatchCard key={m.id} s={s} latest={lastWatchMsg.get(m.watchId) === m.id} nod={nod} store={nod.store} /> : null; }
            case 'receipt': return <ReceiptCard key={m.id} receipt={m.receipt} store={nod.store} title={`${m.title} 주문 완료`} />;
          }
        })}
      </div>
      <form className="composer" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 검정 코트 M, 30만원 이하" aria-label="Nod에게 말하기" enterKeyHint="send" />
        <button type="submit" className="send" aria-label="보내기" disabled={!text.trim()}><ArrowUp size={20} weight="bold" /></button>
      </form>
    </section>
  );
}

/* ── 둘러보기: 제안 묶음과 진열대 ── */
const BROWSE_CATS: Category[] = ['coat', 'jacket', 'knit', 'shirt', 'pants', 'sneakers', 'bag'];
function Browse({ nod, sizes, onGo }: { nod: Nod; sizes: typeof DEFAULT_PROFILE; onGo: () => void }) {
  const [cat, setCat] = useState<Category>('coat');
  const [open, setOpen] = useState<Product | null>(null);
  const products = Object.values(nod.store.getState().products).filter((p) => p.category === cat && p.stock > 0);
  const sugg = useMemo(() => openingSuggestions(nod.store, sizes), [nod.store, sizes]);
  const sizeFor = (p: Product) => (p.category === 'pants' || p.category === 'skirt' ? sizes.bottom : ['sneakers', 'loafers', 'heels', 'boots'].includes(p.category) ? sizes.shoe : p.category === 'bag' ? 'FREE' : sizes.top) ?? 'M';
  return (
    <section className="page" aria-label="둘러보기">
      <h1 className="page-h">둘러보기</h1>
      <h2 className="sec-h">Nod가 할 수 있는 일</h2>
      <SuggestCards items={sugg} nod={nod} onPicked={onGo} />
      <h2 className="sec-h">진열대</h2>
      <div className="cats" role="tablist">
        {BROWSE_CATS.map((c) => <button key={c} type="button" role="tab" aria-selected={c === cat} className="chip-btn" onClick={() => setCat(c)}>{CATEGORY_L[c].ko}</button>)}
      </div>
      <div className="grid">
        {products.map((p) => (
          <button key={p.id} type="button" className="tile" onClick={() => setOpen(p)}>
            <img src={photoUrl(p.id, 360) ?? ''} alt="" loading="lazy" decoding="async" />
            <b>{p.name.ko}</b>
            <span className="num">{won(p.price)}부터</span>
          </button>
        ))}
      </div>
      {open && (
        <div className="sheet-bg" onClick={() => setOpen(null)}>
          <div className="sheet" role="dialog" aria-label={open.name.ko} onClick={(e) => e.stopPropagation()}>
            <img src={photoUrl(open.id, 480) ?? ''} alt="" />
            <b>{open.name.ko}</b>
            <span className="num">{won(open.price)}부터 · 판매처 {nod.store.offersOf(open.id).length}곳</span>
            <p className="ask-sub">직접 담는 대신 Nod에게 맡겨요. 판매처와 배송비까지 비교해 드려요.</p>
            <div className="btns">
              <button type="button" className="btn primary" onClick={() => { nod.send(`${open.name.ko} ${sizeFor(open) === 'FREE' ? '' : sizeFor(open)} 사 줘`.replace(/\s+/g, ' ')); setOpen(null); onGo(); }}>사 줘</button>
              <button type="button" className="btn" onClick={() => { nod.watch(open.id, sizeFor(open)); setOpen(null); onGo(); }}>가격 지켜봐 줘</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ── 한 일 ── */
function Tasks({ nod, onGo }: { nod: Nod; onGo: () => void }) {
  const now = Date.now();
  type Row = { id: string; at: number; title: string; status: string; mine: boolean; line: string };
  const rows: Row[] = [
    ...Object.values(nod.tasks).map((t) => ({ id: t.id, at: t.startedAt, title: t.request, status: STATUS_KO[statusOf(t.console)], mine: statusOf(t.console) === 'mine', line: liveLine(t.console) })),
    ...Object.values(nod.watches).map((s) => ({
      id: s.w.id, at: s.startedAt, title: `${nod.store.getProduct(s.w.productId)?.name.ko ?? ''} 가격 지켜보기`,
      status: s.status === 'watching' ? '대기 중' : s.status === 'asked' ? '내 차례' : s.status === 'bought' ? '완료' : '끝남',
      mine: s.status === 'asked', line: s.last || '지켜보기를 시작했어요',
    })),
  ].sort((a, b) => b.at - a.at);
  const groups = new Map<string, Row[]>();
  for (const r of rows) { const k = dayLabel(r.at, now); groups.set(k, [...(groups.get(k) ?? []), r]); }
  return (
    <section className="page" aria-label="한 일">
      <h1 className="page-h">한 일</h1>
      {rows.length === 0 && <p className="empty">아직 맡기신 일이 없어요. 대화에서 찾을 옷을 말씀해 주세요.</p>}
      {[...groups].map(([day, list]) => (
        <div key={day}>
          <h2 className="sec-h">{day}</h2>
          <ul className="rows">
            {list.map((r) => (
              <li key={r.id}>
                <button type="button" className={`row${r.mine ? ' mine' : ''}`} onClick={onGo}>
                  <span className="row-t"><b>{r.title}</b><small>{r.line}</small></span>
                  <span className="row-s">{r.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/* ── 나 ── */
function Me({ nod, sizes, onSizes, limit, onLimit }: { nod: Nod; sizes: typeof DEFAULT_PROFILE; onSizes: (s: typeof DEFAULT_PROFILE) => void; limit: number; onLimit: (n: number) => void }) {
  const b = benefitsOf(nod.receipts);
  return (
    <section className="page" aria-label="나">
      <h1 className="page-h">나</h1>
      <h2 className="sec-h">내가 받은 것 <span className="tag">데모</span></h2>
      <dl className="stats">
        <div><dt>덜 낸 금액</dt><dd className="num">{won(b.saved)}</dd></div>
        <div><dt>적립</dt><dd className="num">{won(b.points)}</dd></div>
        <div><dt>주문</dt><dd className="num">{b.orders}건</dd></div>
      </dl>
      <p className="hint">덜 낸 금액은 같은 상품의 공식몰 가격과 비교했어요. 적립은 데모 값이에요.</p>

      <h2 className="sec-h">내 사이즈</h2>
      {(['top', 'bottom', 'shoe'] as const).map((k) => (
        <div key={k} className="field">
          <span>{k === 'top' ? '상의' : k === 'bottom' ? '하의' : '신발'}</span>
          <div className="chips">
            {SIZE_COMMON[k].map((s) => <button key={s} type="button" className="chip-btn" aria-pressed={sizes[k] === s} onClick={() => onSizes({ ...sizes, [k]: s })}>{s}</button>)}
          </div>
        </div>
      ))}

      <h2 className="sec-h">결제 한도</h2>
      <div className="field">
        <span>이 금액을 넘으면 "알아서"를 받아도 다시 여쭤봐요</span>
        <div className="chips">
          {[100000, 300000, 500000].map((n) => <button key={n} type="button" className="chip-btn" aria-pressed={limit === n} onClick={() => onLimit(n)}>{won(n)}</button>)}
        </div>
      </div>

      <h2 className="sec-h">Nod가 지키는 것</h2>
      <a className="row link-row" href="#/rules"><span className="row-t"><b>원칙 11가지</b><small>결제는 언제나 여쭤보고, 수수료는 추천 순서를 바꾸지 않아요</small></span></a>
    </section>
  );
}
