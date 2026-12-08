// Band Master 사운드폰트 만들기: GeneralUser GS(전체 약 32 MB)에서 잼에 쓰는 악기·음만 남긴다.
// 쓰는 법: node scripts/make-sf2.mjs <GeneralUser-GS.sf2 경로> [출력 경로]
//   원본: https://www.schristiancollins.com (GeneralUser GS v2.0.3 원본 파일)
//   출력 기본값: public/soundfont/band-master.sf2 (라이선스 글은 public/soundfont/GeneralUser-GS-LICENSE.txt)
// 남기는 것(src/audio/engine/gmMap.ts와 같아야 한다 — gmMap.test.ts가 이 파일의 글을 읽어 확인):
//   멜로디 프리셋(프로그램: [낮은 음, 높은 음]), 드럼 킷 0 Standard · 32 Jazz · 40 Brush(GM 드럼 번호 35~51, 53)
// 샘플은 다시 압축하지 않는다(PCM 16비트 — 재생 중 디코드가 없어 오디오 스레드가 끊기지 않게)
import { readFileSync, writeFileSync } from 'node:fs';
import { SoundBankLoader } from 'spessasynth_core';

const [src, out = 'public/soundfont/band-master.sf2'] = process.argv.slice(2);
if (!src) {
  console.error('쓰는 법: node scripts/make-sf2.mjs <GeneralUser-GS.sf2> [출력]');
  process.exit(1);
}

const MELODIC = {
  0: [36, 96], // 피아노
  4: [36, 96], // 일렉 피아노
  16: [36, 96], // 오르간
  27: [40, 88], // 클린 기타
  29: [40, 88], // 오버드라이브 기타
  30: [52, 62], // 디스토션 기타
  32: [28, 60], // 어쿠스틱 베이스
  33: [28, 60], // 핑거 베이스
  34: [28, 36], // 피크 베이스
  89: [36, 84], // 따뜻한 패드
};
const DRUM_KITS = [0, 32, 40];
const DRUM_NOTES = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 53];

const buf = readFileSync(src);
const bank = SoundBankLoader.fromArrayBuffer(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const vels = new Set(Array.from({ length: 127 }, (_, i) => i + 1));
const keys = (list) => new Map(list.map((n) => [n, vels]));
const range = ([lo, hi]) => keys(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));

const keep = new Map();
for (const p of bank.presets) {
  if (!p.isDrum && p.bankMSB === 0 && p.bankLSB === 0 && MELODIC[p.program]) keep.set(p, range(MELODIC[p.program]));
  else if (p.isDrum && p.bankMSB === 0 && DRUM_KITS.includes(p.program)) keep.set(p, keys(DRUM_NOTES));
}
const want = Object.keys(MELODIC).length + DRUM_KITS.length;
if (keep.size !== want) throw new Error(`프리셋 ${want}개를 찾아야 하는데 ${keep.size}개: ${[...keep.keys()].map((p) => p.name).join(', ')}`);

bank.trim(keep);
const ab = bank.writeSF2({ software: 'band-master make-sf2' });
writeFileSync(out, Buffer.from(ab));
console.log(`${out}: ${ab.byteLength} bytes (${(ab.byteLength / 1024 / 1024).toFixed(2)} MB), 프리셋 ${bank.presets.map((p) => `${p.isDrum ? 'drum ' : ''}${p.program} ${p.name}`).join(' · ')}, 샘플 ${bank.samples.length}개`);
