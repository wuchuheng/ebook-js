import { existsSync } from "node:fs";
import { createRequire } from "node:module";

import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";

const require = createRequire(import.meta.url);

const commonChromiumPaths = [
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chrome",
];

const resolveChromiumExecutable = () => {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  }

  // Try optional @playwright/browser-chromium if available (bundles a browser)
  try {
    const browserChromium = require("@playwright/browser-chromium") as {
      chromium: { executablePath: () => string }
    };
    const bundledPath = browserChromium.chromium.executablePath();
    if (bundledPath && existsSync(bundledPath)) {
      return bundledPath;
    }
  } catch {
    // Optional dependency not installed; continue to path probing
  }

  const discoveredPath = commonChromiumPaths.find((candidate) => existsSync(candidate));
  return discoveredPath;
};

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
          // Allow using a preinstalled browser when the bundled download is unavailable
          launchOptions: (() => {
            const executablePath = resolveChromiumExecutable();
            return executablePath ? { executablePath } : undefined;
          })(),
          channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL,
        },
      ],
      provider: playwright(), // Changed from 'playwright' string to factory
      headless: true, // Run headless by default for speed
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
