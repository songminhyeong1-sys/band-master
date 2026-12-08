import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, INSTRUMENT_IDS, OWNED_MILESTONES, SYNERGIES } from './instruments';
import { GAME_GENRE_IDS } from './genreRules';
import { GENRES } from './genres';
import { songBpm } from './songs';
import { UPGRADES, upgradeDef } from './upgrades';

describe('악기 표', () => {
  it('id가 겹치지 않고 5종', () => {
    expect(new Set(INSTRUMENT_IDS).size).toBe(5);
  });
  it('뒤 악기일수록 비싸고 많이 만든다', () => {
    for (let i = 1; i < INSTRUMENTS.length; i++) {
      expect(INSTRUMENTS[i].baseCost).toBeGreaterThan(INSTRUMENTS[i - 1].baseCost);
      expect(INSTRUMENTS[i].baseRate).toBeGreaterThan(INSTRUMENTS[i - 1].baseRate);
    }
  });
  it('마일스톤은 오름차순', () => {
    expect([...OWNED_MILESTONES].sort((a, b) => a - b)).toEqual(OWNED_MILESTONES);
  });
  it('시너지 every는 1 이상', () => {
    for (const s of SYNERGIES) expect(s.every).toBeGreaterThanOrEqual(1);
  });
});

describe('업그레이드 표', () => {
  it('id가 겹치지 않는다', () => {
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
  });
  it('악기 배율 업그레이드는 그 악기 보유 조건이 있다', () => {
    for (const u of UPGRADES) {
      if (u.effect.kind === 'instrumentMult') expect(u.requires?.instrument).toBe(u.effect.target);
    }
  });
  it('upgradeDef로 찾는다', () => {
    expect(upgradeDef('pad-1')?.name).toBe('메트로놈 연습');
    expect(upgradeDef('없음')).toBeUndefined();
  });
});

describe('곡 템포', () => {
  it('락은 예전 식(90 + (번호×7) % 31)과 같다', () => {
    for (let i = 0; i < 100; i++) expect(songBpm(i, 'rock')).toBe(90 + ((i * 7) % 31));
    expect(songBpm(0, 'rock')).toBe(90);
    expect(songBpm(1, 'rock')).toBe(97);
  });
  it.each(GAME_GENRE_IDS)('%s는 그 장르 템포 범위 안이고 곡 번호마다 같다', (g) => {
    const [min, max] = GENRES[g].bpm;
    for (let i = 0; i < 100; i++) {
      const bpm = songBpm(i, g);
      expect(bpm).toBeGreaterThanOrEqual(min);
      expect(bpm).toBeLessThanOrEqual(max);
      expect(songBpm(i, g)).toBe(bpm);
    }
  });
  it('블루스는 락보다 느린 템포도 나온다', () => {
    expect(songBpm(0, 'blues')).toBe(70);
  });
});
