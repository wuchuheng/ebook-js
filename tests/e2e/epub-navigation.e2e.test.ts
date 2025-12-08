import JSZip from 'jszip'
import { beforeAll, describe, expect, it } from 'vitest'

import { EPUB } from '../../src/epub.js'
import { fromRange, joinIndir } from '../../src/epubcfi.js'

const normalizeHref = (href: string) => href.replace(/^\.\/?/, '').replace(/^\//, '')

describe('EPUB navigation and resources', () => {
  let epub: EPUB
  let loadBlob: (href: string) => Promise<Blob | null>

  beforeAll(async () => {
    const response = await fetch(
      new URL('/ebooks/heidi.epub3.epub', window.location.origin).toString(),
    )
    const buffer = await response.arrayBuffer()
    const zip = await JSZip.loadAsync(buffer)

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

  it('resolves hrefs to the right spine index and anchor', async () => {
    const resolved = epub.resolveHref(
      'OEBPS/7727893907199158240_46409-h-1.htm.xhtml#pgepubid00095',
    )
    if (!resolved) throw new Error('Failed to resolve target href')
    expect(resolved.index).toBe(2)

    const doc = await epub.sections[resolved.index].createDocument()
    const fragment = resolved.anchor(doc)
    expect(fragment?.id).toBe('pgepubid00095')
    expect(fragment?.textContent ?? '').toContain('CHAPTER XI')
  })

  it('creates blob URLs for local assets when loading a section', async () => {
    const targetSection =
      epub.sections.find((section) =>
        section.id.endsWith('7727893907199158240_46409-h-0.htm.xhtml'),
      ) ?? epub.sections[1]

    const url = await targetSection.load()
    expect(url?.startsWith('blob:')).toBe(true)

    const html = await fetch(url ?? '').then((response) => response.text())
    const doc = new DOMParser().parseFromString(html, 'application/xhtml+xml')
    const firstImage = doc.querySelector('img')
    expect(firstImage?.getAttribute('src')?.startsWith('blob:')).toBe(true)

    targetSection.unload()
  })

  it('returns the cover blob with the expected media type', async () => {
    const coverBlob = await epub.getCover()
    expect(coverBlob).not.toBeNull()
    expect(coverBlob?.type).toBe('image/jpeg')
    expect(coverBlob?.size ?? 0).toBeGreaterThan(0)
  })

  it('resolves CFIs produced from the spine back to their section', async () => {
    const targetSection =
      epub.sections.find((section) =>
        section.id.endsWith('7727893907199158240_46409-h-1.htm.xhtml'),
      ) ?? epub.sections[2]

    const doc = await targetSection.createDocument()
    const fragment = doc.getElementById('pgepubid00095') ?? doc.body
    const range = doc.createRange()
    range.setStart(fragment, 0)
    range.setEnd(fragment, 0)

    const baseCfi = targetSection.cfi
    if (!baseCfi) throw new Error('Missing base CFI for target section')
    const cfi = joinIndir(baseCfi, fromRange(range))

    const { index, anchor } = epub.resolveCFI(cfi)
    expect(index).toBe(epub.sections.indexOf(targetSection))

    const resolvedRange = anchor(doc)
    expect(resolvedRange?.startContainer?.ownerDocument).toBe(doc)
    expect(resolvedRange?.collapsed).toBe(true)
  })
})
