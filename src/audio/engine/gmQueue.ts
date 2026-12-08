/**
 * "좋은 소리" 워크릿(gmWorklet.ts)의 예약 큐 — 순수 로직이라 워크릿 밖에서 테스트한다.
 * 메인 스레드가 절대 오디오 시각을 붙인 이벤트를 보내면, 워크릿이 128프레임 블록마다 그 블록에 드는 이벤트를 꺼내
 * 이벤트 자리에서 렌더를 나눈다(renderBlock) — 샘플 단위로 정확한 시작(신스 자체 큐는 블록 맨 앞으로 몰아 최대 2.9 ms 늦다).
 * 앱 코드를 끌어오지 않게 값 import 없이 둔다(워크릿 묶음이 이 파일과 spessasynth_core만 갖게).
 * 예) on(2.0005초, 60) → 48 kHz에서 블록 시작 2.0초면 24번째 프레임에서 켜기
 */

export type GmEventType = 'program' | 'cc' | 'off' | 'on';

export interface GmEvent {
  /** 오디오 클럭 시각(초) */
  time: number;
  /** 출력 번호(gmMap GM_PARTS 순서 = 워크릿 출력) */
  part: number;
  /** 어느 play의 이벤트인지(정지할 때 그 잼 것만 지운다) */
  handle: number;
  type: GmEventType;
  channel: number;
  /** on/off: 음, cc: 컨트롤러 번호, program: 프로그램 */
  a: number;
  /** on: 세기, cc: 값 */
  b: number;
  /** on/off 짝 번호(같은 음이 겹칠 때 앞 음의 늦은 끄기를 거른다). 설정은 0 */
  id: number;
}

/** 같은 시각이면 설정 → 끄기 → 켜기 */
const ORDER: Record<GmEventType, number> = { program: 0, cc: 0, off: 1, on: 2 };

export class GmQueue {
  private parts: GmEvent[][];
  private heads: number[];
  /** (파트, 채널, 음) → 마지막으로 켠 id */
  private latest = new Map<number, number>();

  constructor(partCount: number) {
    this.parts = Array.from({ length: partCount }, () => []);
    this.heads = new Array<number>(partCount).fill(0);
  }

  /** 이벤트를 넣는다(파트마다 시각 순으로 합침). 같은 시각·같은 순위는 넣은 순서 */
  add(events: readonly GmEvent[]): void {
    const touched = new Set<number>();
    for (const e of events) {
      const list = this.parts[e.part];
      if (!list) continue;
      if (!touched.has(e.part)) {
        // 이미 꺼낸 앞부분은 버리고 합친다
        this.parts[e.part] = list.slice(this.heads[e.part]);
        this.heads[e.part] = 0;
        touched.add(e.part);
      }
      this.parts[e.part].push(e);
    }
    for (const p of touched) this.parts[p] = stableSort(this.parts[p]);
  }

  peek(part: number): GmEvent | undefined {
    return this.parts[part]?.[this.heads[part]];
  }

  pop(part: number): GmEvent | undefined {
    const e = this.peek(part);
    if (e) this.heads[part]++;
    return e;
  }

  /** until(초)보다 이른 이벤트를 모두 꺼낸다 */
  take(part: number, until: number): GmEvent[] {
    const out: GmEvent[] = [];
    for (let e = this.peek(part); e && e.time < until; e = this.peek(part)) out.push(this.pop(part)!);
    return out;
  }

  /** 남은 이벤트 수(모든 파트) */
  size(): number {
    return this.parts.reduce((n, l, i) => n + l.length - this.heads[i], 0);
  }

  /** 그 잼의 남은 이벤트를 지우고, 그중 끄기(울리는 음을 멈출 것)를 돌려준다 — 워크릿이 바로 실행 */
  cancel(handle: number): GmEvent[] {
    const offs: GmEvent[] = [];
    this.parts = this.parts.map((list, p) => {
      const rest: GmEvent[] = [];
      for (let i = this.heads[p]; i < list.length; i++) {
        const e = list[i];
        if (e.handle !== handle) rest.push(e);
        else if (e.type === 'off') offs.push(e);
      }
      return rest;
    });
    this.heads.fill(0);
    return offs;
  }

  /** 실행해도 되는가: 끄기는 그 음의 마지막 켜기와 짝일 때만(같은 음이 다시 켜졌으면 앞 음의 끄기는 버림) */
  shouldApply(e: GmEvent): boolean {
    if (e.type !== 'on' && e.type !== 'off') return true;
    const key = (e.part * 16 + e.channel) * 128 + e.a;
    if (e.type === 'on') {
      this.latest.set(key, e.id);
      return true;
    }
    if (this.latest.get(key) !== e.id) return false;
    this.latest.delete(key);
    return true;
  }
}

function stableSort(list: GmEvent[]): GmEvent[] {
  return list
    .map((e, i) => ({ e, i }))
    .sort((x, y) => x.e.time - y.e.time || ORDER[x.e.type] - ORDER[y.e.type] || x.i - y.i)
    .map((x) => x.e);
}

export interface BlockSynth {
  /** start부터 count프레임 렌더(출력에 더한다) */
  process(left: Float32Array, right: Float32Array, start: number, count: number): void;
  apply(e: GmEvent): void;
}

/**
 * 블록 하나(frames프레임, 첫 프레임 시각 blockStart)를 렌더한다. 이벤트 시각을 프레임으로 올림(그 시각보다 일찍 울리지 않게),
 * 그 자리까지 렌더 → 이벤트 적용 → 나머지. 이미 지난 이벤트는 맨 앞에서
 */
export function renderBlock(q: GmQueue, part: number, synth: BlockSynth, left: Float32Array, right: Float32Array, blockStart: number, sampleRate: number, frames: number): void {
  let pos = 0;
  for (let e = q.peek(part); e; e = q.peek(part)) {
    const at = Math.max(pos, Math.ceil((e.time - blockStart) * sampleRate - 1e-6));
    if (at >= frames) break;
    if (at > pos) {
      synth.process(left, right, pos, at - pos);
      pos = at;
    }
    q.pop(part);
    if (q.shouldApply(e)) synth.apply(e);
  }
  if (pos < frames) synth.process(left, right, pos, frames - pos);
}
