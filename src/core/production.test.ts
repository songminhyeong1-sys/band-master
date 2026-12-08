import { describe, expect, it } from 'vitest';
import type { Owned } from './state';
import { initialState, type GameState } from './state';
import { effects } from './effects';
import { instrumentRate, totalRate } from './production';

function withOwned(owned: Partial<Owned>, upgrades: string[] = []): GameState {
  const s = initialState();
  return { ...s, owned: { ...s.owned, ...owned }, upgrades };
}

describe('effects', () => {
  it('업그레이드가 없으면 기본값', () => {
    const fx = effects(initialState());
    expect(fx.instrumentMult.drums).toBe(1);
    expect(fx.padShare).toBe(0);
    expect(fx.synergyBoost).toBe(1);
    expect(fx.beatWindowMs).toBe(80);
  });
  it('산 업그레이드를 합친다', () => {
    const fx = effects(withOwned({}, ['drums-x2', 'drums-x3', 'pad-1', 'pad-2', 'beat-window']));
    expect(fx.instrumentMult.drums).toBe(6);
    expect(fx.padShare).toBeCloseTo(0.03);
    expect(fx.beatWindowMs).toBe(110);
  });
});

describe('생산', () => {
  it('악기가 없으면 0', () => {
    expect(totalRate(initialState()).eq(0)).toBe(true);
  });
  it('드럼 1대 = 0.5/초', () => {
    expect(totalRate(withOwned({ drums: 1 })).toNumber()).toBeCloseTo(0.5);
  });
  it('시너지: 드럼 10 + 베이스 2', () => {
    const s = withOwned({ drums: 10, bass: 2 });
    expect(instrumentRate(s, 'drums').toNumber()).toBeCloseTo(5.3);
    expect(instrumentRate(s, 'bass').toNumber()).toBeCloseTo(8.8);
    expect(totalRate(s).toNumber()).toBeCloseTo(14.1);
  });
  it('보유 25대 마일스톤 ×2', () => {
    expect(instrumentRate(withOwned({ drums: 25 }), 'drums').toNumber()).toBeCloseTo(25);
  });
  it('악기 배율 업그레이드', () => {
    expect(instrumentRate(withOwned({ drums: 10 }, ['drums-x2']), 'drums').toNumber()).toBeCloseTo(10);
  });
  it('합주 연습은 시너지를 2배로', () => {
    const s = withOwned({ drums: 10, bass: 2 }, ['synergy-x2']);
    expect(instrumentRate(s, 'drums').toNumber()).toBeCloseTo(5.6);
  });
  it('리드기타는 밴드 전체 10대마다 +5%', () => {
    const s = withOwned({ drums: 19, lead: 1 });
    expect(instrumentRate(s, 'lead').toNumber()).toBeCloseTo(2750);
  });
});

describe('전체 배율', () => {
  it('globalMult 2면 totalRate 2배', () => {
    const s = withOwned({ drums: 10, bass: 3 });
    expect(totalRate({ ...s, tree: ['t-mult1', 't-mult2'] }).toNumber()).toBeCloseTo(totalRate(s).toNumber() * 3);
    expect(totalRate({ ...s, tree: ['t-mult2'] }).toNumber()).toBeCloseTo(totalRate(s).toNumber() * 2);
  });
});
