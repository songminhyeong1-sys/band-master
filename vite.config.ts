/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 주소: https://songminhyeong1-sys.github.io/band-master/
export default defineConfig({
  base: '/band-master/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
  },
});
