// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { IntlProvider } from 'react-intl'
import { MemoryRouter } from 'react-router-dom'
import { legacy_createStore as createStore } from 'redux'

const plugins = vi.hoisted(() => ({ registry: {} }))

vi.mock('axios', () => ({ default: { get: vi.fn() } }))
vi.mock('../../../frontend/elements', () => ({ Icon: () => null, alertUserResponse: vi.fn() }))
vi.mock('../../../frontend/functions/utils', () => ({ downloadFile: vi.fn(), getServerOrigin: () => 'http://backend' }))
vi.mock('../../../frontend/components/Navbar/NavbarHelp', () => ({ default: () => null }))
vi.mock('../../../frontend/routes/PluginManager', () => ({ pluginManager: { getRegistry: () => plugins.registry } }))

import axios from 'axios'
import PerunNavbar from '../../../frontend/components/Navbar/PerunNavbar'

const card = (id, more) => ({ id, js: `${id}.js`, title: id, imgPath: `/${id}.png`, ...more })
const loaded = (...paths) => ({ routes: paths.map((path) => ({ path })) })
const languages = [{ locale: 'en-US', language: 'en_US', label: 'English' }, { locale: 'ka-GE', language: 'ka_GE', label: 'Georgian' }]

describe('PerunNavbar', () => {
  let root
  let host
  let changeLang
  let logout

  const find = (selector) => host.querySelector(selector)
  const menuOpener = () => find('.nav-title-start > .nav-icon-with-title')
  const userOpener = () => find('.nav-title-end')
  const menuPanel = () => find('.nav-burger-menu')
  const userPanel = () => find('.nav-options')
  const entry = (id) => [...host.querySelectorAll('.nav-burger-option')].find((a) => a.textContent === id)
  const entries = () => [...host.querySelectorAll('.nav-burger-option')].map((a) => a.textContent)
  const option = (text) => [...host.querySelectorAll('.nav-option')].find((o) => o.textContent === text)

  const click = (el) => act(() => {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  const press = (key, more) => act(() => {
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }))
  })
  const focus = (el) => act(() => el.focus())
  const mount = (props) => {
    const state = createStore((s) => s, { security: { svSession: 'sid' }, userInfo: { username: 'someone' } })
    return act(async () => root.render(h(Provider, { store: state },
      h(IntlProvider, { locale: 'en', messages: {}, onError: () => {} },
        h(MemoryRouter, null, h(PerunNavbar, { languageOptions: languages, activeLanguage: 'en_US', changeLang, logout, ...props }))))))
  }
  const store = (cards) => localStorage.setItem('bundleStorage', JSON.stringify(cards))

  beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    plugins.registry = {}
    localStorage.clear()
    changeLang = vi.fn()
    logout = vi.fn()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    await mount()
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  describe('Menu entries', () => {
    it('leaves out a plugin that has no routes or did not load', () => {
      plugins.registry = { farm: loaded('/main/farm'), spatial: {}, labels: loaded() }
      store([card('farm'), card('spatial'), card('labels'), card('missing')])
      click(menuOpener())
      expect(entries()).toEqual(['farm'])
      expect(entry('farm').getAttribute('href')).toBe('/main/farm')
    })

    it('leaves out a cardHidden plugin', () => {
      plugins.registry = { farm: loaded('/main/farm'), hidden: loaded('/main/hidden') }
      store([card('farm'), card('hidden', { cardHidden: true }), card('naits', { cardHidden: true })])
      click(menuOpener())
      expect(entries()).toEqual(['farm'])
    })

    it('shows perun-core, which is never in the plugin registry', () => {
      store([card('perun-core')])
      click(menuOpener())
      expect(entry('perun-core').getAttribute('href')).toBe('/main/perun-core')
    })

    it('links NAITS to its own page', () => {
      store([card('naits')])
      click(menuOpener())
      expect(entry('naits').getAttribute('href')).toBe(`${window.location.origin}/naits/index.html`)
    })

    it('picks up a plugin that loaded after the last time it was open', () => {
      store([card('farm')])
      click(menuOpener())
      expect(entries()).toEqual([])
      click(menuOpener())

      plugins.registry.farm = loaded('/main/farm')
      click(menuOpener())
      expect(entries()).toEqual(['farm'])
    })

    it('opens empty when bundleStorage is missing', () => {
      click(menuOpener())
      expect(menuPanel()).not.toBeNull()
      expect(entries()).toEqual([])
    })
  })

  describe.each([
    ['Menu', menuOpener, menuPanel, '.nav-burger-option'],
    ['user menu', userOpener, userPanel, '.nav-option:not(.no-event)']
  ])('%s', (_name, opener, panel, entrySelector) => {

    beforeEach(() => {
      plugins.registry = { farm: loaded('/main/farm') }
      store([card('farm'), card('naits')])
    })

    it('opens on a click and closes on the next one', () => {
      expect(opener().getAttribute('aria-expanded')).toBe('false')
      click(opener())
      expect(panel()).not.toBeNull()
      expect(opener().getAttribute('aria-expanded')).toBe('true')
      click(opener())
      expect(panel()).toBeNull()
      expect(opener().getAttribute('aria-expanded')).toBe('false')
    })

    it.each([['Enter', 'Enter'], ['Space', ' ']])('opens with %s, on its first entry', (_key, key) => {
      expect(opener().tabIndex).toBe(0)
      focus(opener())
      press(key)
      expect(opener().getAttribute('aria-expanded')).toBe('true')
      expect(document.activeElement).toBe(find(entrySelector))
    })

    it('closes with Enter on the opener', () => {
      click(opener())
      focus(opener())
      press('Enter')
      expect(panel()).toBeNull()
    })

    it('ignores the repeats of a held key', () => {
      focus(opener())
      press('Enter', { repeat: true })
      expect(panel()).toBeNull()
    })

    it('closes on Escape, with focus back on the opener and nothing else hearing the key', () => {
      const elsewhere = vi.fn()
      document.addEventListener('keydown', elsewhere)
      focus(opener())
      press('Enter')
      elsewhere.mockClear()
      press('Escape')
      expect(panel()).toBeNull()
      expect(document.activeElement).toBe(opener())
      expect(elsewhere).not.toHaveBeenCalled()

      press('Escape')
      expect(elsewhere).toHaveBeenCalledTimes(1)
      document.removeEventListener('keydown', elsewhere)
    })

    it('closes on a click elsewhere, or when focus leaves it', () => {
      click(opener())
      click(find('.nav-title'))
      expect(panel()).toBeNull()

      click(opener())
      focus(find('.nav-icon'))
      expect(panel()).toBeNull()
    })
  })

  it('keeps every entry within reach of the keyboard', () => {
    plugins.registry = { farm: loaded('/main/farm') }
    store([card('farm'), card('naits')])
    click(menuOpener())
    expect([...menuPanel().children].every((el) => el.matches('a[href]'))).toBe(true)
    click(userOpener())
    expect([...userPanel().children].filter((el) => el.tabIndex !== 0).map((el) => el.className)).toEqual(['nav-option no-event'])
  })

  it.each([['Enter', 'Enter'], ['Space', ' ']])('picks a language with %s', (_key, key) => {
    click(userOpener())
    focus(option('Georgian'))
    press(key)
    expect(changeLang).toHaveBeenCalledExactlyOnceWith('ka-GE', 'ka_GE')
    expect(userPanel()).toBeNull()
  })

  it.each([['Enter', 'Enter'], ['Space', ' ']])('logs out with %s', (_key, key) => {
    click(userOpener())
    focus(option('perun.navbar.logout'))
    press(key)
    expect(logout).toHaveBeenCalledTimes(1)
  })

  it.each([['Enter', 'Enter'], ['Space', ' ']])('opens the tasks with %s, from a button named with their count', async (_key, key) => {
    axios.get.mockResolvedValue({ data: { data: { count: 3 } } })
    await mount({ renderTasks: true })
    const tasks = find('.nav-title-tasks')
    expect(tasks.getAttribute('role')).toBe('button')
    expect(tasks.getAttribute('aria-label')).toBe('perun.navbar.tasks: 3')

    window.location.hash = ''
    focus(tasks)
    press(key)
    expect(window.location.hash).toBe('#/main/control-programs/user-controls/')
  })
})
