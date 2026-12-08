/**
 * 산 업그레이드의 효과를 하나로 합친다(생산·패드·판정이 함께 쓴다).
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { BASE_BEAT_WINDOW_MS } from '../content/songs';
import { upgradeDef } from '../content/upgrades';
import type { GameState } from './state';

export interface Effects {
  instrumentMult: Record<InstrumentId, number>;
  padShare: number;
  synergyBoost: number;
  beatWindowMs: number;
}

export function effects(s: GameState): Effects {
  const instrumentMult = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 1])) as Record<InstrumentId, number>;
  let padShare = 0;
  let synergyBoost = 1;
  let beatWindowMs = BASE_BEAT_WINDOW_MS;
  for (const id of s.upgrades) {
    const e = upgradeDef(id)?.effect;
    if (!e) continue;
    switch (e.kind) {
      case 'instrumentMult':
        instrumentMult[e.target] *= e.mult;
        break;
      case 'padShare':
        padShare += e.share;
        break;
      case 'synergyBoost':
        synergyBoost *= e.mult;
        break;
      case 'beatWindow':
        beatWindowMs = Math.max(beatWindowMs, e.ms);
        break;
    }
  }
  return { instrumentMult, padShare, synergyBoost, beatWindowMs };
}
