import { describe, expect, it } from 'vitest';
import { upgradeDef } from '../content/upgrades';
import { buyInstrument, buyUpgrade, instrumentCost, isInstrumentVisible, isUpgradeAvailable } from './buy';
import { D } from './num';
import { initialState, type GameState } from './state';

function rich(patch: Partial<GameState> = {}): GameState {
  return { ...initialState(), notes: D(1e12), ...patch };
}

describe('악기 가격', () => {
  it('15 → 18 → 20 (올림)', () => {
    const s = initialState();
    expect(instrumentCost(s, 'drums').toNumber()).toBe(15);
    expect(instrumentCost({ ...s, owned: { ...s.owned, drums: 1 } }, 'drums').toNumber()).toBe(18);
    expect(instrumentCost({ ...s, owned: { ...s.owned, drums: 2 } }, 'drums').toNumber()).toBe(20);
  });
});

describe('악기 보이기', () => {
  it('드럼은 늘 보인다', () => {
    expect(isInstrumentVisible(initialState(), 'drums')).toBe(true);
  });
  it('베이스는 이번 곡에서 100 ♪(가격의 절반)를 벌면 보인다', () => {
    expect(isInstrumentVisible(initialState(), 'bass')).toBe(false);
    expect(isInstrumentVisible({ ...initialState(), songEarned: D(100) }, 'bass')).toBe(true);
  });
  it('가지고 있으면 보인다', () => {
    const s = initialState();
    expect(isInstrumentVisible({ ...s, owned: { ...s.owned, bass: 1 } }, 'bass')).toBe(true);
  });
});

describe('buyInstrument', () => {
  it('돈이 있으면 산다', () => {
    const s = buyInstrument({ ...initialState(), notes: D(20) }, 'drums');
    expect(s.owned.drums).toBe(1);
    expect(s.notes.toNumber()).toBe(5);
  });
  it('돈이 모자라면 그대로', () => {
    const s0 = { ...initialState(), notes: D(10) };
    expect(buyInstrument(s0, 'drums')).toBe(s0);
  });
  it('안 보이는 악기는 못 산다', () => {
    const s0 = rich();
    expect(buyInstrument(s0, 'lead')).toBe(s0);
  });
});

describe('업그레이드', () => {
  it('드럼 10대가 있어야 새 드럼 스틱이 열린다', () => {
    const u = upgradeDef('drums-x2')!;
    const s = rich();
    expect(isUpgradeAvailable({ ...s, owned: { ...s.owned, drums: 9 } }, u)).toBe(false);
    expect(isUpgradeAvailable({ ...s, owned: { ...s.owned, drums: 10 } }, u)).toBe(true);
  });
  it('사면 목록에 들어가고 다시는 못 산다', () => {
    const s0 = rich();
    const s1 = buyUpgrade(s0, 'pad-1');
    expect(s1.upgrades).toEqual(['pad-1']);
    expect(s1.notes.toNumber()).toBe(1e12 - 500);
    expect(buyUpgrade(s1, 'pad-1')).toBe(s1);
  });
  it('없는 id는 그대로', () => {
    const s0 = rich();
    expect(buyUpgrade(s0, '없음')).toBe(s0);
  });
});

describe('가격 배율', () => {
  it('priceMult 0.9면 가격 0.9배(올림)', () => {
    const s = { ...initialState(), owned: { ...initialState().owned, drums: 20 } };
    const plain = instrumentCost(s, 'drums');
    const cheap = instrumentCost({ ...s, tree: ['t-discount1'] }, 'drums');
    // 올림 전 값에 0.9를 곱한 뒤 올리므로 올림된 값의 0.9배와 1 이내로 같다
    expect(Math.abs(cheap.toNumber() - plain.toNumber() * 0.9)).toBeLessThanOrEqual(1);
    expect(cheap.lt(plain)).toBe(true);
  });
});
