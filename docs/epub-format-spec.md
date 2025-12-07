# EPUB 3.2 Format & Parsing Specification

## 1. Overview
This document details the technical structure of the EPUB 3.2 format and the standardized algorithm for parsing it into the internal data models defined in `design-spec.md`.

## 2. Physical Structure (OCF)
An EPUB file is a **ZIP archive** (Open Container Format) with a specific file layout.

### 2.1. `mimetype`
*   **Location**: Root of the ZIP.
*   **Content**: `application/epub+zip` (ASCII, no whitespace).
*   **Requirement**: Must be the *first* file in the archive and uncompressed.
*   **Parser Logic**: Verify this file exists and contains the correct string. If not, treat as invalid or warn.

### 2.2. `META-INF/container.xml`
*   **Location**: `META-INF/container.xml`.
*   **Purpose**: Bootstrapping. Points to the Package Document (OPF).
*   **Structure**:
    ```xml
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
            <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
        </rootfiles>
    </container>
    ```
*   **Parser Logic**:
    1.  Parse XML.
    2.  Find `<rootfile>` element with `media-type="application/oebps-package+xml"`.
    3.  Extract `full-path`. This is the **Root Path** for all subsequent relative resolution.

## 3. The Package Document (OPF)
The OPF file (e.g., `OEBPS/content.opf`) is the central database of the book.

### 3.1. Namespace
`http://www.idpf.org/2007/opf` (often aliased as `opf:`).

### 3.2. `<metadata>`
Contains Dublin Core (dc:) metadata.
*   **Required**: `dc:title`, `dc:language`, `dc:identifier`.
*   **Optional**: `dc:creator` (author), `dc:publisher`, `meta[property="dcterms:modified"]`.
*   **Parsing Logic**:
    *   Map `dc:*` tags to the `BookMetadata` object.
    *   Handle `meta[name="cover"]` (EPUB 2) or `item[properties="cover-image"]` (EPUB 3) to find the cover.

### 3.3. `<manifest>`
Lists *every* resource in the book.
*   **Structure**: `<item id="page1" href="chap1.html" media-type="application/xhtml+xml"/>`.
*   **Parsing Logic**:
    *   Create a lookup map: `ID -> HREF` and `HREF -> MimeType`.
    *   Identify special items:
        *   `properties="nav"` -> Navigation Document (EPUB 3 TOC).
        *   `media-type="application/x-dtbncx+xml"` -> NCX (EPUB 2 TOC).

### 3.4. `<spine>`
Defines the linear reading order.
*   **Structure**: `<itemref idref="page1" linear="yes"/>`.
*   **Parsing Logic**:
    *   Iterate `<itemref>`.
    *   Resolve `idref` -> `manifest item` -> `href`.
    *   Filter out `linear="no"` (optional content) unless specifically requested.
    *   Result: `spine` array in `BookData`.

## 4. Navigation (TOC)

### 4.1. EPUB 3 Navigation Document (`nav.xhtml`)
*   **Format**: Standard HTML5 with `<nav epub:type="toc">`.
*   **Parsing Logic**:
    *   Parse as XML/HTML.
    *   Find `<nav epub:type="toc">`.
    *   Traverse `<ol> -> <li> -> <a>`.
    *   Extract `href` and `text`.
    *   **Crucial**: Support fragmentation IDs (`chap1.html#section2`).

### 4.2. EPUB 2 NCX (`toc.ncx`)
*   **Format**: XML.
*   **Structure**: `<navMap> -> <navPoint> -> <navLabel><text>...</text></navLabel> <content src="..."/>`.
*   **Parsing Logic**:
    *   Fallback if `nav.xhtml` is missing.
    *   Recursive parsing of `<navPoint>`.

## 5. Parsing Algorithm (Step-by-Step)

This function should correspond to `parseEpub(file)` in the design spec.

1.  **Input**: `File` or `ArrayBuffer`.
2.  **Unzip**: Use `jszip` to read entry list.
3.  **Validate**: Check `mimetype` (optional but recommended).
4.  **Locate Root**:
    *   Read `META-INF/container.xml`.
    *   Parse XML.
    *   Get `full-path` (e.g., `content/book.opf`).
5.  **Parse Package**:
    *   Read the OPF file at `full-path`.
    *   Parse XML.
    *   Extract `metadata`, `manifest`, `spine`.
6.  **Locate TOC**:
    *   Check `manifest` for `properties="nav"`.
    *   If found, parse that HTML file for `<nav epub:type="toc">`.
    *   Else, look for `toc.ncx` (via spine `toc` attribute or manifest mime-type).
7.  **Resolve Resources**:
    *   Create a `loadResource(path)` closure.
    *   Logic: `path` -> absolute path in ZIP -> `zip.file(path).async('blob')`.
    *   *Security Note*: When loading HTML/CSS, use `URL.createObjectURL` for blob resources to handle relative paths (e.g., `<img src="../img/pic.jpg">`).
8.  **Output**: Return immutable `BookData`.

## 6. Functional Data Transformation

To adhere to the functional style:

```typescript
const parseMetadata = (opfXml: Document): BookMetadata => { ... }
const parseManifest = (opfXml: Document): Record<string, ManifestItem> => { ... }
const parseSpine = (opfXml: Document, manifest: Record<string, ManifestItem>): string[] => { ... }
const parseTOC = (xml: Document): NavItem[] => { ... }

export const parseEpub = async (data: ArrayBuffer): Promise<BookData> => {
  const zip = await JSZip.loadAsync(data);
  const container = await zip.file('META-INF/container.xml').async('string');
  const opfPath = getOpfPath(container);
  const opfContent = await zip.file(opfPath).async('string');
  const opfDoc = new DOMParser().parseFromString(opfContent, 'application/xml');
  
  return {
    metadata: parseMetadata(opfDoc),
    // ...
  };
};
```
