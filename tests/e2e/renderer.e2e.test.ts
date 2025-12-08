import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { parseEpub, createViewer } from '../../src/main';

describe('Phase 2: Renderer (E2E)', () => {
  let epubBuffer: ArrayBuffer;
  let container: HTMLElement;

  beforeEach(async () => {
    // 1. Setup DOM container
    container = document.createElement('div');
    container.id = 'viewer';
    document.body.appendChild(container);

    // 2. Load Book
    const response = await fetch('/tests/e2e/fixtures/heidi.epub3.epub');
    epubBuffer = await response.arrayBuffer();
  });

  afterEach(() => {
    document.body.removeChild(container);
  });

  it('should initialize the viewer and inject an iframe', async () => {
    // 1. Parse
    const { bookData, loadResource } = await parseEpub(epubBuffer);

    // 2. Create Viewer
    const viewer = createViewer(container, bookData, loadResource, {
      theme: 'light'
    });

    // 3. Assertions
    // Check if iframe exists in container
    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    
    // Check state initialization
    const state = viewer.state$.getValue();
    expect(state.status).toBe('loading');
    
    // Wait for ready state (simple poll for now, or subscribe)
    await new Promise<void>(resolve => {
      const unsub = viewer.state$.subscribe(s => {
        if (s.status === 'ready') {
          unsub();
          resolve();
        }
      });
    });

    expect(viewer.state$.getValue().status).toBe('ready');
    
    // Cleanup
    viewer.destroy();
  });
});
