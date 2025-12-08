# E2E Testing Specification

## 1. Introduction

### Goal
To ensure the robustness and reliability of the `@wuchuheng/ebook` library through comprehensive End-to-End (E2E) testing. This specification defines the testing infrastructure, scenarios, and standards for validating the library's functionality in real browser environments.

### Framework
We use **Vitest** with **Playwright** (`@vitest/browser-playwright`) to run tests in actual browser instances (Chromium, etc.). This allows us to test:
-   Real DOM interactions (Shadow DOM, Iframes).
-   File API and Blob handling.
-   Visual rendering (CSS Columns).
-   Event propagation.

## 2. Infrastructure Setup

### 2.1 Configuration (`vitest.e2e.config.ts`)
The configuration enables browser mode, sets up necessary headers (COOP/COEP for potential future SharedArrayBuffer usage), and points to the test files.

```typescript
// Key settings
export default defineConfig({
  test: {
    include: ["**/*.e2e.test.ts"],
    browser: {
      enabled: true,
      provider: 'playwright',
      instances: [{ browser: 'chromium' }],
    },
    // Server headers for security contexts
    server: {
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "require-corp",
      }
    }
  }
});
```

### 2.2 Directory Structure
```
tests/
└── e2e/
    ├── parser.e2e.test.ts    # Phase 1: Parsing logic tests
    ├── render.e2e.test.ts    # Phase 2: Viewer rendering tests
    ├── navigation.e2e.test.ts# Phase 3: Next/Prev/GoTo tests
    └── fixtures/
        └── heidy.zip/        # Unzipped test book (or zip file)
```

## 3. Test Scenarios (TDD Roadmap)

### Phase 1: The Parser (Current Focus)
These tests verify that `parseEpub` correctly extracts data from a real EPUB file.

**Scenario 1.1: Valid Parsing**
-   **Input**: Load `public/ebooks/heidy.zip` (simulated as a Zip file or fetched).
-   **Action**: Call `parseEpub(arrayBuffer)`.
-   **Assertion**: 
    -   `metadata.title` should be "Heidi".
    -   `spine` should contain items.
    -   `toc` should not be empty (once implemented).

**Scenario 1.2: Resource Loading**
-   **Action**: Use the returned `loadResource(path)`.
-   **Assertion**: Loading the cover image path returns a valid `Blob` with size > 0.

### Phase 2: The Viewer
**Scenario 2.1: Initialization**
-   **Action**: `createViewer(div, bookData, loader)`.
-   **Assertion**: Iframe is injected into the container.

**Scenario 2.2: Rendering Content**
-   **Action**: Wait for `status` to be 'ready'.
-   **Assertion**: Iframe `body` contains text from the first chapter.

### Phase 3: Navigation & Interaction
**Scenario 3.1: Next Page**
-   **Action**: Click "Next" button or call `viewer.next()`.
-   **Assertion**: `scrollLeft` of the container increases by `clientWidth`.

**Scenario 3.2: Click to Select**
-   **Action**: Simulate click at specific coordinates.
-   **Assertion**: Correct `CFI` is generated.

## 4. Running Tests
-   **Command**: `pnpm run test:e2e`
-   **CI/CD**: These tests should run on every PR to `main`.
