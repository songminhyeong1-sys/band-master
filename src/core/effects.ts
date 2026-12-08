/**
 * 산 업그레이드의 효과를 하나로 합친다(생산·패드·판정이 함께 쓴다).
 */
import { GENRE_RULES } from '../content/genreRules';
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { BASE_OFFLINE_CAP_SEC, LOOPER_BASE_EFF } from '../content/balance';
import { treeNode } from '../content/tree';
import { PEDAL_MULT_PER_LEVEL, type PedalId } from '../content/pedals';
import { BASE_BEAT_WINDOW_MS } from '../content/songs';
import { upgradeDef } from '../content/upgrades';
import type { GameState } from './state';
import { pedalSlots } from './unlocks';

export interface Effects {
  instrumentMult: Record<InstrumentId, number>;
  padShare: number;
  synergyBoost: number;
  beatWindowMs: number;
  globalMult: number;
  padMult: number;
  priceMult: number;
  offlineCapSec: number;
  looperEff: number;
  startNotes: number;
}

export function effects(s: GameState): Effects {
  // 슬롯 안에 장착한 페달만 효과가 있다(한 번만 계산)
  const slots = s.equipped.slice(0, pedalSlots(s));
  const equippedLevel = (id: PedalId): number => (slots.includes(id) ? s.pedals[id] : 0);
  const instrumentMult = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 1])) as Record<InstrumentId, number>;
  let padShare = 0;
  let synergyBoost = 1;
  let beatWindowMs = BASE_BEAT_WINDOW_MS;
  let globalMult = 1;
  let padMult = 1;
  let priceMult = 1;
  let offlineHours = 1;
  let looperEff = LOOPER_BASE_EFF;
  let startNotes = 0;
  for (const id of s.tree) {
    const e = treeNode(id)?.effect;
    if (!e) continue;
    switch (e.kind) {
      case 'globalMult': globalMult *= e.mult; break;
      case 'padMult': padMult *= e.mult; break;
      case 'priceMult': priceMult *= e.mult; break;
      case 'offlineCapHours': offlineHours = Math.max(offlineHours, e.hours); break;
      case 'startNotes': startNotes = Math.max(startNotes, e.notes); break;
      case 'looperEff': looperEff = Math.max(looperEff, e.eff); break;
    }
  }
  // 지금 장르가 강하게 하는 악기
  for (const [id, m] of Object.entries(GENRE_RULES[s.genre].boosts)) instrumentMult[id as InstrumentId] *= m;
  // 장착한 페달
  const od = 1 + PEDAL_MULT_PER_LEVEL * equippedLevel('overdrive');
  const ch = 1 + PEDAL_MULT_PER_LEVEL * equippedLevel('chorus');
  instrumentMult.lead *= od;
  instrumentMult.rhythm *= od;
  instrumentMult.keys *= ch;
  instrumentMult.bass *= ch;
  padMult *= 1 + PEDAL_MULT_PER_LEVEL * equippedLevel('compressor');
  looperEff += 0.1 * equippedLevel('delay');
  const offlineCapSec = BASE_OFFLINE_CAP_SEC * offlineHours + equippedLevel('reverb') * BASE_OFFLINE_CAP_SEC;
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
  return { instrumentMult, padShare, synergyBoost, beatWindowMs, globalMult, padMult, priceMult, offlineCapSec, looperEff, startNotes };
}
