import NodApp from './v2/NodApp';
import Landing from './v2/Landing';
import { useEffect, useState } from 'react';

const read = () => (location.hash.startsWith('#/app') ? 'app' : 'landing');

/** 해시 라우팅: #/ 랜딩(#/rules는 랜딩의 원칙 섹션), #/app 대화. 설정 화면은 없다(맡길지는 일마다 대화에서 묻는다, R2). */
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
