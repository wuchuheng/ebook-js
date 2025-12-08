import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";

/**
 * E2E Test Configuration for @wuchuheng/ebook
 */
export default defineConfig({
  test: {
    // Include E2E tests
    include: [
      "tests/e2e/**/*.e2e.test.ts",
    ],

    // Browser testing configuration
    browser: {
      enabled: true,
      instances: [
        {
          browser: "chromium",
        },
      ],
      provider: playwright(), // Changed from 'playwright' string to factory
      headless: false, // Run headless by default for speed
    },

    // Test timeout for E2E tests (30s)
    testTimeout: 30000,

    // Reporters
    reporters: ["default"],
  },

  // Server configuration for potential future needs (SAB, etc.)
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  },

  // Build configuration for test dependencies
  build: {
    target: "esnext",
    minify: false,
  },

  // Optimize dependencies
  optimizeDeps: {
    include: ["jszip"],
  },
});
