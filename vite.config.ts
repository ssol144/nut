import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 상대 경로로 빌드해야 어떤 주소(아티팩트, Firebase Hosting, Capacitor)에 올려도 동작한다
  base: './',
  build: {
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
