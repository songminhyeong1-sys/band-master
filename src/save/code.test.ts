// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { exportCode, importCode } from './code';
import { SaveError } from './serialize';

describe('세이브 코드', () => {
  it('내보낸 코드를 가져오면 같은 상태', () => {
    const code = exportCode({ ...initialState(), notes: D('3.3e33'), upgrades: ['pad-1'] }, 777);
    expect(code.startsWith('BM1.')).toBe(true);
    const r = importCode(code);
    expect(r.state.notes.toString()).toBe(D('3.3e33').toString());
    expect(r.state.upgrades).toEqual(['pad-1']);
    expect(r.savedAt).toBe(777);
  });
  it('앞뒤 공백은 무시', () => {
    const code = exportCode(initialState(), 1);
    expect(() => importCode(`  ${code}\n`)).not.toThrow();
  });
  it('다른 문자열은 SaveError', () => {
    expect(() => importCode('hello')).toThrow(SaveError);
  });
  it('중간이 바뀌면 SaveError', () => {
    const code = exportCode(initialState(), 1);
    const [p, body, sum] = code.split('.');
    const broken = `${p}.${body.slice(0, -4)}AAAA.${sum}`;
    expect(() => importCode(broken)).toThrow(SaveError);
  });
});
