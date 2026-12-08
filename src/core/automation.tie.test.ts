/**
 * runManagers의 같은 가격 규칙. 실제 표에서는 맡은 악기 가격이 정확히 같아지는 보유 수 조합이 없어서,
 * 이 파일에서만 베이스 가격 규칙을 드럼과 같게(15 × 1.15^n) 바꾼 악기 표로 진짜 동점을 만든다.
 */
import { describe, expect, it, vi } from 'vitest';
import type { InstrumentDef, InstrumentId } from '../content/instruments';
import { runManagers } from './automation';
import { instrumentCost } from './buy';
import { D } from './num';
import { initialState } from './state';

// vi.mock은 import보다 먼저 돈다(끌어올림)
vi.mock('../content/instruments', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../content/instruments')>();
  const patched: readonly InstrumentDef[] = orig.INSTRUMENTS.map((d) => (d.id === 'bass' ? { ...d, baseCost: 15, costGrowth: 1.15 } : d));
  return { ...orig, INSTRUMENTS: patched, instrumentDef: (id: InstrumentId) => patched.find((d) => d.id === id)! };
});

describe('runManagers 같은 가격', () => {
  /** 곡 5개(드럼·베이스 매니저), 베이스가 보이도록 이번 곡 번 양을 준다 */
  const base = (notes: number) => ({ ...initialState(), songsCompleted: 5, notes: D(notes), songEarned: D(1000) });

  it('드럼과 베이스 가격이 정말 같다(전제)', () => {
    const s = base(0);
    expect(instrumentCost(s, 'drums').eq(instrumentCost(s, 'bass'))).toBe(true);
  });

  it('가격이 같으면 INSTRUMENT_IDS 앞 순서(드럼)를 산다', () => {
    const s = runManagers(base(15));
    expect(s.owned).toMatchObject({ drums: 1, bass: 0 });
  });

  it('드럼을 사서 비싸지면 다음엔 더 싼 베이스, 다시 같아지면 드럼', () => {
    // 15(드럼) → 15(베이스, 드럼은 18) → 18(드럼, 둘 다 18) → 18(베이스)
    const s = runManagers(base(15 + 15 + 18 + 18));
    expect(s.owned).toMatchObject({ drums: 2, bass: 2 });
    expect(s.notes.toNumber()).toBe(0);
  });
});
