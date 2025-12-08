import JSZip from 'jszip'
import { beforeAll, describe, expect, it } from 'vitest'

import { EPUB } from '../../src/epub.js'

const normalizeHref = (href: string) => href.replace(/^\.\/?/, '').replace(/^\//, '')

describe('EPUB public API', () => {
  let epub: EPUB
  let loadBlob: (href: string) => Promise<Blob | null>
  const bookmarksPayload = {
    last: 'OEBPS/7727893907199158240_46409-h-0.htm.xhtml#pgepubid00002',
    progress: 0.25,
  }

  beforeAll(async () => {
    const response = await fetch(
      new URL('/ebooks/heidi.epub3.epub', window.location.origin).toString(),
    )
    const buffer = await response.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)

    // Inject Calibre bookmarks to exercise getCalibreBookmarks()
    const encodedBookmarks = 'encoding=json+base64:' + btoa(JSON.stringify(bookmarksPayload))
    zip.file('META-INF/calibre_bookmarks.txt', encodedBookmarks)

    const sizes = new Map<string, number>()
    await Promise.all(
      Object.values(zip.files).map(async (file) => {
        if (file.dir) return
        const data = await file.async('uint8array')
        sizes.set(file.name, data.byteLength)
      }),
    )

    const getFile = (href: string) => zip.file(normalizeHref(href))

    const loadText = async (href: string) => {
      const file = getFile(href)
      if (!file) return null
      return file.async('text')
    }

    loadBlob = async (href: string) => {
      const file = getFile(href)
      if (!file) return null
      const data = await file.async('uint8array')
      return new Blob([data])
    }

    const getSize = (href: string) => sizes.get(normalizeHref(href)) ?? 0

    epub = new EPUB({ loadText, loadBlob, getSize })
    await epub.init()
  })

  it('splits TOC hrefs and finds TOC fragments', async () => {
    const [path, fragment] = epub.splitTOCHref('OEBPS/toc.xhtml#np-2')
    expect(path).toBe('OEBPS/toc.xhtml')
    expect(fragment).toBe('np-2')

    const navItem = epub.resources.getItemByHref(path)
    if (!navItem) throw new Error('Navigation document missing from manifest')
    const doc = await epub.loadDocument(navItem)
    const target = epub.getTOCFragment(doc, fragment)
    expect(target?.id).toBe(fragment)
    expect(target?.textContent ?? '').toContain('INTRODUCTION')
  })

  it('detects external URLs while allowing blob/internal links', () => {
    expect(epub.isExternal('https://example.com/foo')).toBe(true)
    expect(epub.isExternal('blob:local-resource')).toBe(false)
    expect(epub.isExternal('../OEBPS/wrap0000.xhtml')).toBe(false)
  })

  it('loads manifest items directly and exposes sizes', async () => {
    const spineItem = epub.resources.spine[0]
    const manifestItem = epub.resources.getItemByID(spineItem.idref)
    if (!manifestItem) throw new Error('Spine item missing from manifest')

    const doc = await epub.loadDocument(manifestItem)
    expect(doc.documentElement?.localName).toBe('html')
    expect(epub.sections[0].size).toBeGreaterThan(0)
  })

  it('returns injected Calibre bookmarks', async () => {
    const bookmarks = await epub.getCalibreBookmarks()
    expect(bookmarks).toEqual(bookmarksPayload)
  })

  it('handles media overlay start/stop gracefully without overlays', async () => {
    const overlay = epub.getMediaOverlay()
    await expect(overlay.start(0)).resolves.toBeUndefined()
    overlay.pause()
    overlay.resume()
    overlay.stop()
  })

  it('returns null for unknown or external href resolution', () => {
    expect(epub.resolveHref('https://example.com#foo')).toBeNull()
    expect(epub.resolveHref('non-existent.xhtml#missing')).toBeNull()
  })

  it('returns an empty split for missing TOC href values', () => {
    expect(epub.splitTOCHref(undefined as unknown as string)).toEqual([])
  })
})
