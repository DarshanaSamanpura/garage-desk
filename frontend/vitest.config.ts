import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    // Screen tests wait up to 5 s for a page that loads in several steps
    // (tests/garage/server.tsx); a test needs headroom beyond that wait.
    testTimeout: 15_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/main.tsx",                    // bootstrap, no logic worth pinning
        "src/components/ui/**/index.ts",   // pure re-exports, no logic worth pinning
        "src/**/*.d.ts",
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        statements: 70,
        branches: 60,
      },
    },
  },
});
