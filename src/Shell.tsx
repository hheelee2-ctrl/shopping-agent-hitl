import NodApp from './v2/NodApp';
import Landing from './v2/Landing';
import { useEffect, useState } from 'react';

// 첫 화면은 대화. 소개는 #/about, 원칙은 #/rules로 연다.
const read = () => (/^#\/(about|rules)/.test(location.hash) ? 'landing' : 'app');

/** 해시 라우팅: 기본(#/, #/app) 대화, #/about 소개, #/rules 소개의 원칙 섹션. 설정 화면은 없다(맡길지는 일마다 대화에서 묻는다, R2). */
export default function Shell() {
  const [route, setRoute] = useState<'landing' | 'app'>(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      if (location.hash.startsWith('#/rules')) requestAnimationFrame(() => document.getElementById('rules')?.scrollIntoView());
      else window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // 테마는 저장된 값을 따른다(index.html이 처음 칠할 때 넣는다)
  useEffect(() => { document.documentElement.lang = 'ko'; }, []);
  return route === 'app' ? <NodApp /> : <Landing />;
}
