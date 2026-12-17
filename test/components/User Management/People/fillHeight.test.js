// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { nextFill, useFillHeight } from '../../../../frontend/components/User Management/People/fillHeight'

describe('nextFill', () => {
  it('grows or shrinks the grid by the gap to the limit', () => {
    expect(nextFill({ height: 400, bottom: 700, limit: 760 })).toBe(460)
    expect(nextFill({ height: 400, bottom: 900, limit: 760 })).toBe(260)
  })

  it('keeps a minimum height on a short window', () => {
    expect(nextFill({ height: 400, bottom: 1000, limit: 600 })).toBe(260)
    expect(nextFill({ height: 400, bottom: 1000, limit: 600, min: 120 })).toBe(120)
  })
})

describe('useFillHeight', () => {
  let root
  let host
  afterEach(() => {
    act(() => root?.unmount())
    host?.remove()
  })

  // The wrapper ends `extra` px below the grid body and starts at `top` px in the scroller at its top.
  const mount = ({ top, extra, scrollTop = 0, scrollerBottom = 760, padding = 8 }) => {
    let fire = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor (callback) { fire = callback }
      observe () {}
      disconnect () {}
    })
    vi.stubGlobal('innerHeight', 800)
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    host = document.createElement('div')
    host.style.overflowY = 'auto'
    host.style.paddingBottom = `${padding}px`
    host.scrollTop = scrollTop
    document.body.appendChild(host)
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: scrollerBottom })
    const seen = []
    const Probe = () => {
      const [height, ref] = useFillHeight(400)
      seen.push(height)
      const wrap = (node) => {
        ref(node)
        if (node) node.getBoundingClientRect = () => ({ top: top - scrollTop, bottom: top - scrollTop + height + extra })
      }
      return h('div', { ref: wrap }, h('div', { className: 'perun-grid', style: { height } }))
    }
    root = createRoot(host)
    act(() => root.render(h(Probe)))
    return { seen, measure: () => act(() => fire()) }
  }

  it('ends the wrapper at the scroller bottom less its padding', () => {
    const { seen, measure } = mount({ top: 300, extra: 90 })
    measure()
    expect(seen.at(-1)).toBe(760 - 8 - 300 - 90)
    measure()
    expect(seen.at(-1)).toBe(362)
  })

  it('gives the same height while the scroller is scrolled down', () => {
    const { seen, measure } = mount({ top: 300, extra: 90, scrollTop: 150 })
    measure()
    expect(seen.at(-1)).toBe(362)
  })

  it('with whole, fits everything the scroller holds, footer and card padding included, however tall the card is drawn', () => {
    let fire = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor (callback) { fire = callback }
      observe () {}
      disconnect () {}
    })
    vi.stubGlobal('innerHeight', 800)
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    host = document.createElement('div')
    host.style.overflowY = 'auto'
    document.body.appendChild(host)
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 760 })
    const seen = []
    const Probe = () => {
      const [height, ref] = useFillHeight(400, true)
      seen.push(height)
      const card = (node) => {
        if (node) node.getBoundingClientRect = () => ({ top: 200, bottom: 760 })
      }
      const wrap = (node) => {
        ref(node)
        if (node) node.getBoundingClientRect = () => ({ top: 300, bottom: 300 + height + 90 })
      }
      const foot = (node) => {
        if (node) node.getBoundingClientRect = () => ({ top: 300 + height + 90, bottom: 300 + height + 90 + 36 })
      }
      const grid = h('div', { className: 'perun-grid', style: { height } })
      return h('div', { ref: card, style: { paddingBottom: '20px' } }, h('div', { ref: wrap }, grid), h('footer', { ref: foot }))
    }
    root = createRoot(host)
    act(() => root.render(h(Probe)))
    act(() => fire())
    expect(seen.at(-1)).toBe(760 - 300 - 90 - 36 - 20)
    act(() => fire())
    expect(seen.at(-1)).toBe(314)
  })

  it('waits for the grid to be drawn', () => {
    vi.stubGlobal('ResizeObserver', class {
      constructor (callback) { this.callback = callback }
      observe () { this.callback() }
      disconnect () {}
    })
    host = document.createElement('div')
    document.body.appendChild(host)
    const seen = []
    const Probe = () => {
      const [height, ref] = useFillHeight(400)
      seen.push(height)
      return h('div', { ref }, h('p', null, 'Loading'))
    }
    root = createRoot(host)
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    act(() => root.render(h(Probe)))
    expect(new Set(seen)).toEqual(new Set([400]))
  })
})
