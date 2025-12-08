import JSZip from 'jszip'
import { beforeAll, describe, expect, it } from 'vitest'

import { EPUB } from '../../src/epub.js'

const normalizeHref = (href: string) => href.replace(/^\.\/?/, '').replace(/^\//, '')

describe('EPUB (Heidi EPUB3)', () => {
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

  it('extracts metadata and cover resources', async () => {
    expect(epub.metadata.title).toBe('Heidi')
    expect(epub.metadata.language).toContain('en')

    const authors = Array.isArray(epub.metadata.author)
      ? epub.metadata.author
      : [epub.metadata.author].filter(Boolean)
    const authorNames = authors
      .map((author) => {
        if (typeof author === 'string') return author
        const name = author?.name
        if (typeof name === 'string') return name
        if (name && typeof name === 'object') return Object.values(name)
        return null
      })
      .flat()
      .filter(Boolean)
    expect(authorNames.some((name) => /Johanna\s+Spyri/i.test(name ?? ''))).toBe(true)

    const coverItem = epub.resources.cover
    expect(coverItem?.href).toMatch(/cover-image\.jpg$/)
    expect(coverItem?.mediaType).toBe('image/jpeg')
    if (!coverItem) throw new Error('Cover item missing from manifest')
    const coverBlob = await loadBlob(coverItem.href)
    expect(coverBlob?.size ?? 0).toBeGreaterThan(0)
  })

  it('loads sections with navigation entries', async () => {
    expect(epub.sections.length).toBe(5)
    expect(epub.toc?.length ?? 0).toBeGreaterThan(0)

    const headerSection = epub.sections.find((section) =>
      section.id.endsWith('7727893907199158240_46409-h-0.htm.xhtml'),
    ) ?? epub.sections[1]

    const doc = await headerSection.createDocument()
    const bodyText = doc.querySelector('body')?.textContent ?? ''
    expect(bodyText).toContain('Project Gutenberg eBook of Heidi')
  })
})
