import type { SizeProfile, StyleProfile } from '../engine/types';
import { DEFAULT_PROFILE } from '../store/catalog';
import { cleanProfile } from '../store/taste';
import { SIZE_SETS } from '../store/types';

/** 내 사이즈와 스타일은 이 기기에만 저장한다(서버로 보내지 않는다). */
const SIZE_KEY = 'nod.sizes';
const STYLE_KEY = 'nod.style';
const KINDS = ['top', 'bottom', 'shoe'] as const;

export const EMPTY_STYLE: StyleProfile = { moods: [], likeColors: [], avoidColors: [], avoidMaterials: [] };

/** 저장해 둔 내 사이즈. 없거나 체계에 없는 값은 기본값으로 채운다. */
export function loadSizes(): SizeProfile {
  try {
    const v = JSON.parse(localStorage.getItem(SIZE_KEY) ?? '{}') as SizeProfile;
    return { ...DEFAULT_PROFILE, ...Object.fromEntries(KINDS.filter((k) => v[k] && SIZE_SETS[k].includes(v[k]!)).map((k) => [k, v[k]])) };
  } catch { return DEFAULT_PROFILE; }
}
export function saveSizes(v: SizeProfile) {
  try { localStorage.setItem(SIZE_KEY, JSON.stringify(v)); } catch { /* 저장 불가 환경은 무시 */ }
}
export function loadStyle(): StyleProfile {
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    return raw ? cleanProfile(JSON.parse(raw)) : EMPTY_STYLE;
  } catch { return EMPTY_STYLE; }
}
