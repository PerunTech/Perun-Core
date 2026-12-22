// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { IntlProvider } from 'react-intl'
import { MemoryRouter } from 'react-router-dom'
import { legacy_createStore as createStore } from 'redux'

const index = vi.hoisted(() => ({ guides: [] }))

vi.mock('../../../frontend/elements', () => ({ Icon: () => null }))
vi.mock('../../../frontend/elements/guides/helpApi', () => ({ createBlobCache: () => ({ revokeAll: () => {} }) }))
vi.mock('../../../frontend/components/Navbar/useGuideIndex', () => ({ useGuideIndex: () => ({ guides: index.guides, indexFailed: false }) }))
vi.mock('../../../frontend/components/Navbar/useGuideDoc', () => ({ useGuideDoc: () => ({ doc: { loading: true }, resolveImage: () => {} }) }))
vi.mock('../../../frontend/components/Navbar/useDrawerExports', () => ({ useDrawerExports: () => ({}) }))
vi.mock('../../../frontend/components/MarkdownEditor/MarkdownPreview', () => ({ default: () => null }))
vi.mock('../../../frontend/components/RichTextEditor/RichTextView', () => ({ default: () => null }))
vi.mock('../../../frontend/components/Loading/Loading', () => ({ default: () => null }))

import NavbarHelp from '../../../frontend/components/Navbar/NavbarHelp'

const guide = (name) => ({ fileName: `en_US_${name}.md`, objectId: name, anchorId: 1, notes: { route: '/main/farm' } })

describe('NavbarHelp', () => {
  let root
  let host

  const button = () => host.querySelector('.nav-title-help')
  const drawer = () => host.querySelector('.help-panel')
  const isOpen = () => drawer().classList.contains('help-panel--open')
  const press = (key) => act(() => {
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    index.guides = [guide('a'), guide('b')]
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    const store = createStore((s) => s, { security: { svSession: 'sid' }, intl: { locale: 'en-US' } })
    act(() => root.render(h(Provider, { store },
      h(IntlProvider, { locale: 'en', messages: {}, onError: () => {} },
        h(MemoryRouter, { initialEntries: ['/main/farm'] }, h(NavbarHelp))))))
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it.each([['Enter', 'Enter'], ['Space', ' ']])('opens the drawer with %s, and gives focus back on Escape', (_key, key) => {
    expect(button().getAttribute('role')).toBe('button')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    act(() => button().focus())
    press(key)
    expect(isOpen()).toBe(true)
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(drawer())

    press('Escape')
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(button())
  })

  it('still opens and closes on a click', () => {
    act(() => button().click())
    expect(isOpen()).toBe(true)
    act(() => button().click())
    expect(isOpen()).toBe(false)
  })
})
