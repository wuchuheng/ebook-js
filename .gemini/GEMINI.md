# Gemini's Memory

## User Preferences

-   **Text Selection**: The user prefers using custom XML tags (e.g., `<selected>word</selected>`) over markdown-style `**word**` for marking selected text in context strings.
-   **Context Extraction**: Include preceding and succeeding paragraphs if the current paragraph has fewer than 20 words.
-   **Context Expansion**: Refine context expansion logic to handle empty/insufficient adjacent sections recursively until a sufficient word count is reached.

## Project Preferences

-   **Package Manager**: Use `npm` for running scripts (e.g., `npm run test:e2e`) instead of `pnpm` to avoid potential issues.
-   **Test Command**: Use `npm run test:e2e` for E2E tests.
-   **Code Style**: Functional Programming (FP) style preferred over OOP.
-   **Documentation**: Maintain strict documentation standards as per `.clinerules/base_rules.md`.

# Project Context: @wuchuheng/ebook

## 1. Project Overview

**@wuchuheng/ebook** is a lightweight, modern, and developer-friendly npm library designed for parsing and rendering EPUB files in the browser.

**Core Philosophy:**

-   **Functional Programming:** Adopts a strict functional approach, avoiding classes and inheritance in favor of pure functions, closures, and immutable data structures.
-   **Visual Accuracy:** Solves common EPUB rendering issues (like "jumping" and inaccurate page counts) by using "Visual Screens" based on CSS Multi-column layout rather than "Virtual Pages".
-   **Reactive State:** Uses a lightweight observer pattern for state management.

**Key Technologies:**

-   **Language:** TypeScript
-   **Bundler:** Vite
-   **Testing:** Vitest (Unit/E2E), Playwright (Browser E2E)
-   **Dependencies:** `jszip` (parsing), standard DOM APIs.

## 2. Architecture

The library is composed of standalone modules that transform data:

-   **`parser`**: Pure functions. Takes a `File` or `ArrayBuffer`, returns `BookData` (pure data) and a `ResourceLoader`.
-   **`renderer`**: Closures. Takes a DOM Container and `BookData`, returns a `Viewer` interface.
-   **`store`**: Lightweight custom Observer pattern for `ViewerState`.

**Data Flow:**
`File` -> `parseEpub(File)` -> `BookData` + `loadResource` -> `createViewer(...)` -> `ViewerInstance`

**State Management:**
State is immutable and reactive. Key state properties include `progressPercentage`, `currentScreen`, and `totalScreens` (calculated dynamically based on viewport).

## 3. Building and Running

The project uses `pnpm` (inferred from `pnpm-lock.yaml`) and `npm` scripts.

| Command               | Description                                           |
| :-------------------- | :---------------------------------------------------- |
| `npm run dev`         | Starts the Vite development server.                   |
| `npm run build`       | Builds the project for production (Vite build + TSC). |
| `npm run build:watch` | Watches for changes and rebuilds (uses `nodemon`).    |
| `npm run test:e2e`    | Runs end-to-end tests using Vitest and Playwright.    |

## 4. Key Files & Directories

-   `src/main.ts`: Main entry point. Exports `parseEpub`, `createViewer`, and types.
-   `docs/design-spec.md`: **CRITICAL**. Detailed functional specification, architectural decisions, and data models. Read this before making architectural changes.
-   `docs/epub-format-spec.md`: Details on the EPUB 3.2 format and parsing logic.
-   `docs/e2e-test-spec.md`: Strategy for browser-based testing.
-   `.clinerules/base_rules.md`: Comprehensive coding standards and rules.
-   `tests/e2e/`: End-to-end tests and fixtures.

## 5. Development Conventions

**Strict Adherence Required:**

1.  **Readability First**: Code must be understandable by humans above all else.
2.  **Functional Style**:
    -   **NO Classes**: Use factory functions and closures.
    -   **Pure Functions**: Prefer pure functions for logic (`parser`).
    -   **Immutable Data**: All data models (`BookData`, `ViewerState`) are `Readonly`.
3.  **Three-Phase Processing Pattern**: For functions >10 lines, strictly follow:
    1.  `// 1. Input validation`
    2.  `// 2. Core processing`
    3.  `// 3. Output`
4.  **Documentation**:
    -   JSDoc for all public APIs.
    -   Explain _WHY_, not just _WHAT_.
    -   Use numeric comments (`// 1.`, `// 1.1`) inside function bodies to denote steps.
5.  **No "Magic" Numbers/Strings**: Use constants or descriptive variables.
6.  **Error Handling**: Fail fast. Validate inputs immediately.

**Rendering Strategy:**

-   **Do NOT** calculate page numbers based on file size or character count.
-   **DO** calculate "screens" based on `scrollWidth / clientWidth` of the CSS Multi-column container.
-   **DO NOT** use `pageX` for navigation logic; use `scrollLeft`.
-   **Hit Testing**: Use `document.caretRangeFromPoint` for interactions to handle the multi-column layout correctly.
