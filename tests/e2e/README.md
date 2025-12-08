# End-to-end tests

These tests run headless in Playwright Chromium via Vitest's browser runner. If
the default Playwright browser download is blocked, you can point the runner to
an existing Chromium/Chrome installation by exporting one of these environment
variables before running `npm run test:e2e`:

- `PLAYWRIGHT_CHROMIUM_EXECUTABLE`: absolute path to a local Chromium/Chrome
  executable (for example `/usr/bin/chromium` or `/usr/bin/google-chrome`).
- `PLAYWRIGHT_CHROMIUM_CHANNEL`: channel name such as `chrome`, `chrome-beta`,
  or `chromium` to use an already-installed browser.

Example:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:e2e
```

The Vitest configuration will also try a few common system locations
(`/usr/bin/chromium`, `chromium-browser`, or `google-chrome*`) and, if you
optionally install `@playwright/browser-chromium`, will fall back to the bundled
binary exposed via `chromium.executablePath()`.

## Running in Docker with bundled Playwright browsers

If you cannot install Chrome/Chromium locally, you can run the tests inside the
official Playwright Docker image, which already includes the required browser
binaries. From the project root:

```bash
npm run test:e2e:docker
```

The script mounts the current working directory into the container, installs
dependencies inside the container if needed, and executes the headless E2E
suite with the bundled Playwright Chromium.
