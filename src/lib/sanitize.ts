const ALLOWED = new Set([
  'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'P', 'BR', 'DIV', 'SPAN', 'MARK', 'IMG',
  'UL', 'OL', 'LI', 'A', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'BLOCKQUOTE', 'CODE', 'PRE', 'HR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
])

const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'SVG', 'LINK', 'META'])

function clean(node: Element) {
  for (const child of Array.from(node.children)) {
    const tag = child.tagName

    if (DROP.has(tag)) {
      child.remove()
      continue
    }

    if (!ALLOWED.has(tag)) {
      child.replaceWith(...Array.from(child.childNodes))
      continue
    }

    // Many rich sources express formatting with inline styles instead of
    // semantic tags. Convert those before stripping the style attribute.
    const style = child.getAttribute('style') || ''
    const wraps: string[] = []
    if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(style)) wraps.push('b')
    if (/font-style\s*:\s*italic/i.test(style)) wraps.push('i')
    if (/text-decoration[^;]*underline/i.test(style)) wraps.push('u')
    if (/text-decoration[^;]*line-through/i.test(style)) wraps.push('s')

    const bg = style.match(/background(?:-color)?\s*:\s*(#[0-9a-f]{3,8}|rgb\([^)]+\))/i)
    if (bg && child.innerHTML) {
      wraps.push(`mark data-bg="${bg[1]}"`)
    }

    if (wraps.length && child.innerHTML) {
      let inner = child.innerHTML
      for (const w of [...wraps].reverse()) {
        const close = w.split(' ')[0]
        inner = `<${w}>${inner}</${close}>`
      }
      child.innerHTML = inner
    }

    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase()
      const allowedAttr =
        (tag === 'A' && (name === 'href' || name === 'title')) ||
        (tag === 'MARK' && name === 'data-bg' && /^(#[0-9a-f]{3,8}|rgb\([^)]+\))$/i.test(attr.value)) ||
        (tag === 'IMG' && name === 'src' && /^(data:image\/|https?:\/\/)/i.test(attr.value)) ||
        name === 'colspan' || name === 'rowspan'
      if (!allowedAttr) {
        child.removeAttribute(attr.name)
      } else if (name === 'href' && !/^(https?:|mailto:)/i.test(attr.value.trim())) {
        child.removeAttribute(attr.name)
      }
    }

    if (tag === 'A') {
      child.setAttribute('target', '_blank')
      child.setAttribute('rel', 'noopener noreferrer')
    }

    clean(child)
  }
}

export function sanitizeHtml(dirty: string): string {
  const doc = new DOMParser().parseFromString(dirty || '', 'text/html')
  clean(doc.body)
  return doc.body.innerHTML
}

// Restore the saved highlight color onto rendered <mark> elements.
export function applyMarkColors(root: HTMLElement | null) {
  if (!root) return
  root.querySelectorAll('mark[data-bg]').forEach((el) => {
    const color = el.getAttribute('data-bg')
    if (color) (el as HTMLElement).style.backgroundColor = color
  })
}
