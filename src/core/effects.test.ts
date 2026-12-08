import { describe, expect, it } from 'vitest';
import { PEDAL_MULT_PER_LEVEL } from '../content/pedals';
import { effects } from './effects';
import { initialState, type GameState } from './state';

const base = (p: Partial<GameState> = {}): GameState => ({ ...initialState(), ...p });
const pedals = (p: Partial<GameState['pedals']>) => ({ ...initialState().pedals, ...p });

describe('effects: 트리·페달·장르', () => {
  it('초깃값은 효과 없음', () => {
    const fx = effects(initialState());
    expect(fx.globalMult).toBe(1);
    expect(fx.padMult).toBe(1);
    expect(fx.priceMult).toBe(1);
    expect(fx.offlineCapSec).toBe(3600);
    expect(fx.looperEff).toBe(0.5);
    expect(fx.startNotes).toBe(0);
  });
  it('t-mult1·t-mult2 → globalMult 3', () => {
    expect(effects(base({ tree: ['t-mult1', 't-mult2'] })).globalMult).toBe(3);
  });
  it('t-offline2·t-offline1 → 4시간, 리버브 2레벨 장착 → +2시간', () => {
    const tree = ['t-offline2', 't-offline1'];
    expect(effects(base({ tree })).offlineCapSec).toBe(4 * 3600);
    const s = base({ tree, songsCompleted: 10, albumsReleased: 1, pedals: pedals({ reverb: 2 }), equipped: ['reverb'] });
    expect(effects(s).offlineCapSec).toBe(6 * 3600);
  });
  it('리버브 레벨이 있어도 장착 안 하면 효과 없음', () => {
    const s = base({ albumsReleased: 1, pedals: pedals({ reverb: 2 }), equipped: [] });
    expect(effects(s).offlineCapSec).toBe(3600);
  });
  it('슬롯 1인데 2개 장착 → 앞의 1개만', () => {
    const s = base({ albumsReleased: 1, pedals: pedals({ overdrive: 2, chorus: 2 }), equipped: ['overdrive', 'chorus'] });
    const fx = effects(s);
    expect(fx.instrumentMult.lead).toBe(1 + PEDAL_MULT_PER_LEVEL * 2);
    expect(fx.instrumentMult.keys).toBe(1);
  });
  it('슬롯이 0이면 장착해도 효과 없음', () => {
    const s = base({ pedals: pedals({ overdrive: 2 }), equipped: ['overdrive'] });
    expect(effects(s).instrumentMult.lead).toBe(1);
  });
  it('장르 blues → lead instrumentMult 3배', () => {
    const fx = effects(base({ genre: 'blues' }));
    expect(fx.instrumentMult.lead).toBe(3);
    expect(fx.instrumentMult.drums).toBe(1);
  });
  it('t-looper1 + 딜레이 1레벨 장착 → 0.85', () => {
    const s = base({ tree: ['t-looper1'], albumsReleased: 1, pedals: pedals({ delay: 1 }), equipped: ['delay'] });
    expect(effects(s).looperEff).toBeCloseTo(0.85);
  });
  it('컴프레서·트리 패드 배율, 시작 음표·가격 배율', () => {
    const s = base({ tree: ['t-pad1', 't-start1', 't-start2', 't-discount1', 't-discount2'], albumsReleased: 1, pedals: pedals({ compressor: 2 }), equipped: ['compressor'] });
    const fx = effects(s);
    expect(fx.padMult).toBe(2 * (1 + PEDAL_MULT_PER_LEVEL * 2));
    expect(fx.startNotes).toBe(100000);
    expect(fx.priceMult).toBeCloseTo(0.765);
  });
});
