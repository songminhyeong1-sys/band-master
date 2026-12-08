import { describe, expect, it } from 'vitest';
import { D } from './num';
import { initialState, type GameState } from './state';
import { buyPedal, canBuyPedal, equipPedal, unequipPedal } from './pedals';

/** albums 앨범을 발매한 상태(1→슬롯 1, 2→슬롯 2) */
function withAlbums(albums: number, fans = 10): GameState {
  return { ...initialState(), albumsReleased: albums, fans: D(fans) };
}

describe('페달 사기', () => {
  it('슬롯이 열리기 전엔 못 산다', () => {
    const s0 = withAlbums(0);
    expect(canBuyPedal(s0, 'overdrive')).toBe(false);
    expect(buyPedal(s0, 'overdrive')).toBe(s0);
  });
  it('레벨 0→1은 팬 1, 1→2는 팬 2', () => {
    const s1 = buyPedal(withAlbums(1), 'overdrive');
    expect(s1.pedals.overdrive).toBe(1);
    expect(s1.fans.toNumber()).toBe(9);
    const s2 = buyPedal(s1, 'overdrive');
    expect(s2.pedals.overdrive).toBe(2);
    expect(s2.fans.toNumber()).toBe(7);
  });
  it('팬이 부족하면 못 산다', () => {
    const s0 = withAlbums(1, 0);
    expect(buyPedal(s0, 'overdrive')).toBe(s0);
  });
});

describe('페달 장착', () => {
  const owned = (albums: number): GameState => {
    const s = withAlbums(albums);
    return { ...s, pedals: { ...s.pedals, overdrive: 1, delay: 1, chorus: 1 } };
  };
  it('빈 슬롯에 장착한다', () => {
    expect(equipPedal(owned(1), 'overdrive').equipped).toEqual(['overdrive']);
  });
  it('슬롯이 꽉 차면 장착 안 됨', () => {
    const s1 = equipPedal(owned(1), 'overdrive');
    expect(equipPedal(s1, 'delay')).toBe(s1);
  });
  it('레벨 0이면 장착 안 됨', () => {
    const s0 = withAlbums(1);
    expect(equipPedal(s0, 'reverb')).toBe(s0);
  });
  it('이미 낀 것은 다시 안 낀다', () => {
    const s1 = equipPedal(owned(2), 'overdrive');
    expect(equipPedal(s1, 'overdrive')).toBe(s1);
  });
  it('해제 후 다른 것 장착', () => {
    const s1 = equipPedal(owned(1), 'overdrive');
    const s2 = equipPedal(unequipPedal(s1, 'overdrive'), 'delay');
    expect(s2.equipped).toEqual(['delay']);
  });
  it('안 낀 것을 해제해도 그대로', () => {
    const s0 = owned(1);
    expect(unequipPedal(s0, 'delay')).toBe(s0);
  });
});
