# Modern EPUB Library Design Specification (Functional Style)

## 1. Introduction

### Goal
To build a lightweight, modern, and developer-friendly npm library for parsing and rendering EPUB files in the browser. The library adopts a **Functional Programming** approach, avoiding classes and inheritance in favor of pure functions, closures, and immutable data structures.

### Problem Statement
Existing libraries (`epub.js`) often suffer from:
-   **Inaccurate Pagination**: "Page numbers" are unreliable in reflowable content. Users often experience skipping content or jumping multiple "pages" because the library tries to predict page counts based on unstable metrics.
-   **OOP Complexity**: Heavy class hierarchies make the code hard to debug, tree-shake, and reason about.
-   **State Mutation**: Internal state is often mutated unpredictably, leading to "desync" issues between the UI and the actual book position.

### References
-   [EPUB 3.2 Format & Parsing Specification](./epub-format-spec.md): Detailed breakdown of the file format and parsing algorithms.

## 2. The "Page Count" & Jumping Issue

### Why it happens
In a reflowable EPUB (unlike a PDF), "pages" do not exist. Text flows into the available space.
1.  **The "Prediction" Trap**: Libraries often try to pre-calculate "Total Pages" by simulating rendering or using file size. This is a guess.
2.  **The Jumping Bug**: If a library says "Page 10 starts at character 500", but on your screen (due to font size) character 500 is actually on the 3rd screen, asking for "Page 10" jumps you wildly. Or, if `next()` is calculated by "CFI ranges" rather than visual columns, it might advance too far.

### The Solution: "Visual Screens" vs. "Virtual Pages"
To prevent jumping and ensure accuracy:
1.  **CSS Columns**: We use standard CSS Multi-column layout. The browser handles the flow.
2.  **Logic**: "Next Page" is strictly `container.scrollLeft += container.clientWidth`. This is physically impossible to get wrong. You always see the exact next slice of content.
3.  **Real-time Calculation**: We do not pre-calculate "Page 10 of 100". We calculate "Screen 5 of 23" *right now* based on the current render. "Page numbers" are derived from the *current* visual state, not stored metadata.

## 3. Architecture: Functional Composition

The library consists of standalone modules that transform data.

### Core Modules

1.  **`parser`**: Pure functions. Takes a File, returns a `Book` object (data-only, no methods).
2.  **`renderer`**: Closures. Takes a Container and a Book, returns a `Viewer` interface (actions).
3.  **`store`**: State management (RxJS-style or simple Pub/Sub). Holds the `ViewerState`.

### Data Flow
`File` -> `parse(File)` -> `BookData` -> `createViewer(Element, BookData)` -> `ViewerInstance`

## 4. Interface Design

### Data Models (Immutable)

```typescript
export type BookMetadata = Readonly<{
  title: string;
  creator: string;
  description?: string;
  coverUrl?: string;
}>;

export type NavItem = Readonly<{
  id: string;
  label: string;
  href: string;
  subitems?: readonly NavItem[];
}>;

export type BookData = Readonly<{
  metadata: BookMetadata;
  toc: readonly NavItem[];
  spine: readonly string[]; // List of IDs/HREFs
  // Internal accessors (hidden from public API if possible)
  loadResource: (path: string) => Promise<Blob>; 
}>;
```

### Viewer State

```typescript
export type ViewerState = Readonly<{
  /** 
   * Global percentage (0-1). Stable across devices.
   */
  progressPercentage: number;
  
  /** 
   * The current visual screen number (e.g., 5). 
   * specific to current device/settings.
   */
  currentScreen: number;
  
  /** 
   * Total screens for current chapter (e.g., 12).
   */
  totalScreens: number;
  
  /**
   * The active TOC item.
   */
  currentChapter: NavItem | null;
  
  /**
   * Status of the viewer.
   */
  status: 'loading' | 'ready' | 'error';
}>;
```

### Main Entry Point (`src/main.ts`)

```typescript
import { Viewer, createViewer, parseEpub } from './index';

// 1. Parsing (Pure, Stateless)
const bookData = await parseEpub(fileOrUrl);

// 2. Rendering (Stateful Closure)
const viewer = createViewer(document.getElementById('app'), bookData, {
  theme: 'light',
  fontSize: 18
});

// 3. Reactive State (Subscription)
const unsubscribe = viewer.subscribe((state) => {
  console.log(`Screen ${state.currentScreen} / ${state.totalScreens}`);
  console.log(`Chapter: ${state.currentChapter?.label}`);
});

// 4. Actions
viewer.next(); 
viewer.goTo('chapter-id');
viewer.setTheme({ body: { background: '#333', color: '#fff' } });
```

### Type Definitions

```typescript
export type ViewerOptions = {
  theme?: 'light' | 'dark' | object;
  fontSize?: number;
  initialLocation?: string; // CFI or href
};

export type Viewer = {
  // Navigation
  next: () => Promise<void>;
  prev: () => Promise<void>;
  goTo: (target: string | number) => Promise<void>;
  
  // Customization
  setTheme: (theme: object) => void;
  setFontSize: (px: number) => void;
  
  // State
  getState: () => ViewerState;
  subscribe: (listener: (state: ViewerState) => void) => () => void;
  destroy: () => void;
};
```

## 5. Implementation Details

### The `createViewer` Factory

This function sets up the DOM, initializes the state, and returns the API object. It avoids `this` context issues entirely.

```typescript
export const createViewer = (
  container: HTMLElement, 
  book: BookData, 
  options: ViewerOptions
): Viewer => {
  // Private State (Closure)
  let state: ViewerState = initialState;
  const listeners = new Set<(s: ViewerState) => void>();
  
  // Private DOM Setup
  const iframe = document.createElement('iframe');
  // ... setup iframe ...

  // Internal Logic
  const updateState = (updates: Partial<ViewerState>) => {
    state = { ...state, ...updates };
    listeners.forEach(fn => fn(state));
  };

  const renderPage = async (spineIndex: number) => {
    // ... load content ...
    updateState({ status: 'ready' });
  };

  // Public Actions
  const next = async () => {
    // Logic: scrollLeft += clientWidth
    // If at end of chapter, load next chapter
  };

  return {
    next,
    prev,
    goTo: async (t) => { /* ... */ },
    setTheme: (t) => { /* ... */ },
    setFontSize: (s) => { /* ... */ },
    getState: () => state,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy: () => { /* cleanup */ }
  };
};
```

### Accurate Page Count Calculation (Dynamic)

To handle window resizing and font changes correctly, we must abandon static "page counts". Instead, we recalculate on every layout change (debounce `resize` event).

**Formula:**
`Total Screens = Math.ceil(ContentScrollWidth / ViewportWidth)`

**Logic Flow:**
1.  **Event:** Window Resize or Font Size Change.
2.  **Action:** The viewer detects the event.
3.  **Measurement:**
    *   `contentWidth = iframe.contentDocument.body.scrollWidth` (Total width of the chapter laid out in columns).
    *   `viewWidth = iframe.clientWidth` (Width of one screen).
4.  **Calculation:**
    *   `totalScreens = Math.ceil(contentWidth / viewWidth)`
    *   `currentScreen = Math.floor(iframe.contentWindow.scrollX / viewWidth) + 1`
5.  **State Update:** `updateState({ currentScreen, totalScreens })`

This ensures that if the user maximizes the window, `totalScreens` drops (e.g., from 20 to 10), and `currentScreen` adjusts proportionally, keeping the user on the same *text* but a different *screen number*.

## 7. Interaction & Coordinate System

### The "Crazy X Value" Bug
In a horizontal multi-column layout, the `scrollWidth` of a single chapter can be massive (e.g., 10,000px). 
-   **The Problem**: A standard `click` event's `pageX` includes the total scroll distance. If a library attempts to map this raw `pageX` back to a "page number" or CFI without perfectly accounting for column gaps and offsets, it fails.
-   **The Fix**: **Never do manual coordinate math.**

### Strategy: Viewport-Relative APIs
We rely entirely on the browser's native hit-testing, which understands the multi-column layout natively.

1.  **Hit Testing**: When a user interacts (clicks/taps), we use `document.caretRangeFromPoint(e.clientX, e.clientY)`.
    *   **Why**: This API takes *viewport* coordinates (0 to WindowWidth) and returns the exact DOM Node and Offset under the cursor. It ignores the massive `scrollWidth` entirely.
2.  **CFI Generation**: Once we have the DOM Node + Offset from the hit test, we generate the CFI directly from that node.
3.  **Selection**: For highlighting, we use `window.getSelection()`, which again works on DOM Nodes, not X/Y coordinates.

## 8. Roadmap

1.  **Phase 1: Pure Parser**: Implement `parseEpub` using `jszip`. Input `File` -> Output `BookData`. No DOM involved.
2.  **Phase 2: Functional Renderer**: Create the `createViewer` factory. Implement basic IFrame injection.
3.  **Phase 3: Screen-based Navigation**: Implement `next/prev` using CSS Column offsets (`scrollLeft`) to solve the "jumping" bug.
4.  **Phase 4: Reactive Progress**: Implement the `subscribe` system and DOM-Range mapping for `currentChapter` detection.