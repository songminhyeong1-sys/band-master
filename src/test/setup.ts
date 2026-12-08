/**
 * Vitest 공용 설정. 화면 테스트 뒤 DOM과 localStorage를 비운다.
 * node 환경 파일(// @vitest-environment node)에서도 돈다 — Node의 localStorage는 설정에 따라 던질 수 있어 try로 감싼다.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  if (typeof document === 'undefined') return;
  try {
    localStorage.clear();
  } catch {
    // 저장소가 없는 환경
  }
});
