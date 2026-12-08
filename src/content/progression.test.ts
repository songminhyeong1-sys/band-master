import { describe, expect, it } from 'vitest';
import { GAME_GENRE_IDS, GENRE_RULES } from './genreRules';
import { MANAGER_INSTRUMENTS, MILESTONES, type FeatureId } from './milestones';
import { PEDAL_IDS, PEDALS, pedalCost } from './pedals';
import { TREE, treeNode } from './tree';

describe('작곡 트리 표', () => {
  it('노드 id에 중복이 없다', () => {
    const ids = TREE.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('requires는 있는 노드이고 표에서 그 노드보다 앞에 있다', () => {
    TREE.forEach((n, i) => {
      if (n.requires === undefined) return;
      expect(treeNode(n.requires)).toBeDefined();
      expect(TREE.findIndex((m) => m.id === n.requires)).toBeLessThan(i);
    });
  });
  it('cost는 모두 0보다 크다', () => {
    for (const n of TREE) expect(n.cost).toBeGreaterThan(0);
  });
});

describe('장르 규칙 표', () => {
  it('장르 5개 모두 규칙이 있고 rock은 해금 조건이 없다', () => {
    expect(GAME_GENRE_IDS).toHaveLength(5);
    for (const id of GAME_GENRE_IDS) expect(GENRE_RULES[id].id).toBe(id);
    expect(GENRE_RULES.rock.unlock).toEqual({});
  });
});

describe('마일스톤 표', () => {
  it('by별로 at이 오름차순이다', () => {
    for (const by of ['songs', 'albums'] as const) {
      const ats = MILESTONES.filter((m) => m.by === by).map((m) => m.at);
      expect(ats).toEqual([...ats].sort((a, b) => a - b));
    }
  });
  it('모든 FeatureId가 정확히 한 번 나온다', () => {
    const all: FeatureId[] = [
      'selection', 'looper', 'managerRhythm', 'managerHarmony', 'managerLead', 'autoUpgrades',
      'albumTab', 'autoComplete', 'pedalSlot1', 'pedalSlot2', 'pedalSlot3', 'ending',
    ];
    const seen = MILESTONES.flatMap((m) => [...m.features]);
    expect([...seen].sort()).toEqual([...all].sort());
  });
  it('매니저가 맡는 악기', () => {
    expect(MANAGER_INSTRUMENTS.managerRhythm).toEqual(['drums', 'bass']);
    expect(MANAGER_INSTRUMENTS.managerHarmony).toEqual(['rhythm', 'keys']);
    expect(MANAGER_INSTRUMENTS.managerLead).toEqual(['lead']);
  });
});

describe('페달 표', () => {
  it('페달 가격은 baseCost × (레벨 + 1)', () => {
    expect(pedalCost('delay', 0)).toBe(1);
    expect(pedalCost('delay', 3)).toBe(4);
  });
  it('페달 5개, 설명은 레벨마다 한국어 문자열', () => {
    expect(PEDAL_IDS).toHaveLength(5);
    for (const id of PEDAL_IDS) {
      expect(PEDALS[id].desc(1)).not.toBe('');
      expect(PEDALS[id].desc(1)).not.toBe(PEDALS[id].desc(2));
    }
  });
});
