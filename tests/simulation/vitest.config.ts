import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/simulation/**/*.sim.ts'], testTimeout: 600_000, disableConsoleIntercept: true },
});
