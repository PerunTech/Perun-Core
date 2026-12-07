import { useLayoutEffect, useState } from 'react'

const MIN = 260

const scrollParent = (el) => {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if (overflowY === 'auto' || overflowY === 'scroll') return node
  }
  return null
}

const px = (value) => parseFloat(value) || 0
const bottomOf = (node) => node.getBoundingClientRect().bottom + px(getComputedStyle(node).marginBottom)
// The content may be stretched to fill the scroller, so it ends where its last child does, plus its own padding.
const contentEnd = (node) => {
  const style = getComputedStyle(node)
  const last = node.lastElementChild
  return last ? bottomOf(last) + px(style.paddingBottom) + px(style.borderBottomWidth) + px(style.marginBottom) : bottomOf(node)
}

export const nextFill = ({ height, bottom, limit, min = MIN }) => Math.max(min, Math.round(height + limit - bottom))

// Measured as if scrolled to the top, so the height holds while the page scrolls.
export const useFillHeight = (initial, whole = false) => {
  const [height, setHeight] = useState(initial)
  const [el, setEl] = useState(null)

  useLayoutEffect(() => {
    if (!el) return undefined
    const scroller = scrollParent(el)
    const content = whole && scroller ? scroller.lastElementChild : null
    const measure = () => {
      const drawn = parseFloat(el.querySelector('.perun-grid')?.style.height)
      if (!drawn) return
      const offset = scroller ? scroller.scrollTop : window.scrollY
      const limit = scroller
        ? Math.min(window.innerHeight, scroller.getBoundingClientRect().bottom) - px(getComputedStyle(scroller).paddingBottom)
        : window.innerHeight
      const next = nextFill({ height: drawn, bottom: (content ? contentEnd(content) : bottomOf(el)) + offset, limit })
      setHeight(current => (Math.abs(next - current) < 2 ? current : next))
    }
    const observer = new ResizeObserver(measure)
    for (const node of [el, el.parentElement, scroller, content]) if (node) observer.observe(node)
    return () => observer.disconnect()
  }, [el, whole])

  return [height, setEl]
}
