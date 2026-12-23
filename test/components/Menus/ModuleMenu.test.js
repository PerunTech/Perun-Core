// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { legacy_createStore as createStore } from 'redux'

// Plugin loads wait here until a test settles them, as a script would until it arrives.
const plugins = vi.hoisted(() => ({ registry: {}, pending: {} }))

vi.mock('axios', () => ({ default: { get: vi.fn() } }))
vi.mock('../../../frontend/model', () => ({ store: { dispatch: vi.fn() } }))
vi.mock('../../../frontend/elements', () => ({ alertUserResponse: vi.fn() }))
vi.mock('../../../frontend/config', () => ({ svConfig: { restSvcBaseUrl: '', triglavRestVerbs: { GET_CONFIGURATION_MODULE_DB: '/cards/' } } }))
vi.mock('../../../frontend/functions/utils', () => ({ getServerOrigin: () => '' }))
vi.mock('../../../frontend/routes/PluginManager', () => ({
  pluginManager: {
    getRegistry: () => plugins.registry,
    loadPlugin: (id) => new Promise((resolve, reject) => { plugins.pending[id] = { resolve, reject } })
  }
}))
vi.mock('../../../frontend/components/ComponentsIndex', async () => {
  const { createElement } = await import('react')
  return { Loading: () => createElement('div', { className: 'fade-wrapper' }) }
})

import axios from 'axios'
import { alertUserResponse } from '../../../frontend/elements'
import ModuleMenu from '../../../frontend/components/Menus/ModuleMenu'

const card = (id, deps = []) => ({ id, js: `${id}.js`, deps: JSON.stringify(deps), title: id, imgPath: `/${id}.png` })
const direct = (id, deps) => ({ ...card(id, deps), cardDirectAccess: true })

const arrive = (id) => act(async () => {
  plugins.registry[id] = { routes: [{ path: `/main/${id}` }] }
  plugins.pending[id].resolve({ id, value: plugins.registry[id] })
  delete plugins.pending[id]
})
const fail = (id) => act(async () => {
  plugins.pending[id].reject({ id, value: new Error(`Script failed to load for plugin ${id}.`) })
  delete plugins.pending[id]
})
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)))

describe('ModuleMenu', () => {
  let root
  let host

  const loading = () => host.querySelector('.fade-wrapper') !== null
  const cards = () => [...host.querySelectorAll('#mainGrid .moduleCard')].map((a) => a.id)
  const mount = async () => {
    const store = createStore((state) => state, { security: { svSession: 'sid' } })
    act(() => root.render(h(Provider, { store }, h(MemoryRouter, null, h(ModuleMenu)))))
    await settle()
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    plugins.registry = {}
    plugins.pending = {}
    localStorage.clear()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('shows Loading while the card list and every round of plugin scripts load, then all the cards', async () => {
    let answer
    axios.get.mockReturnValue(new Promise((resolve) => { answer = resolve }))
    await mount()
    expect(loading()).toBe(true)

    answer({ data: { data: [card('a'), card('b', ['a'])] } })
    await settle()
    expect(Object.keys(plugins.pending)).toEqual(['a'])
    expect(loading()).toBe(true)

    await arrive('a')
    await settle()
    expect(Object.keys(plugins.pending)).toEqual(['b'])
    expect(loading()).toBe(true)

    await arrive('b')
    await settle()
    expect(loading()).toBe(false)
    expect(cards()).toEqual(['a', 'b'])
  })

  it('drops Loading at once when every plugin is already loaded', async () => {
    plugins.registry = { a: { routes: [{ path: '/main/a' }] } }
    axios.get.mockResolvedValue({ data: { data: [card('a')] } })
    await mount()
    expect(loading()).toBe(false)
    expect(cards()).toEqual(['a'])
  })

  it('drops Loading once a failed plugin and the ones depending on it are left out', async () => {
    axios.get.mockResolvedValue({ data: { data: [card('a'), card('b', ['a']), card('c')] } })
    await mount()
    await fail('a')
    await arrive('c')
    await settle()
    expect(plugins.pending).toEqual({})
    expect(loading()).toBe(false)
    expect(cards()).toEqual(['c'])
  })

  it('drops Loading when a plugin depends on one missing from the list', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    axios.get.mockResolvedValue({ data: { data: [card('a', ['gone'])] } })
    await mount()
    expect(loading()).toBe(false)
    expect(warn).toHaveBeenCalledWith('Skipping plugin a: its dependency gone is not available.')
  })

  it('drops Loading for an empty card list', async () => {
    axios.get.mockResolvedValue({ data: { data: [] } })
    await mount()
    expect(loading()).toBe(false)
    expect(cards()).toEqual([])
  })

  it('links the legacy naits card to its own page, without loading a naits script', async () => {
    axios.get.mockResolvedValue({ data: { data: [card('naits')] } })
    await mount()
    expect(plugins.pending).toEqual({})
    expect(cards()).toEqual(['naits'])
    expect(host.querySelector('#naits').getAttribute('href')).toBe(`${window.location.origin}/naits/index.html`)
  })

  describe('with a direct-access card', () => {
    let replace
    beforeEach(() => {
      replace = vi.spyOn(window.location, 'replace').mockImplementation(() => {})
    })

    it('goes to the plugin once it and its dependencies load, with Loading up until the page leaves', async () => {
      axios.get.mockResolvedValue({ data: { data: [card('a'), direct('x', ['a'])] } })
      await mount()
      await arrive('a')
      await settle()
      expect(Object.keys(plugins.pending)).toEqual(['x'])
      expect(replace).not.toHaveBeenCalled()

      await arrive('x')
      await settle()
      expect(replace).toHaveBeenCalledWith(expect.stringMatching(/#\/main\/x$/))
      expect(loading()).toBe(true)
    })

    it('goes at once to a plugin already loaded', async () => {
      plugins.registry = { x: { routes: [{ path: '/main/x' }] } }
      axios.get.mockResolvedValue({ data: { data: [direct('x')] } })
      await mount()
      expect(replace).toHaveBeenCalledWith(expect.stringMatching(/#\/main\/x$/))
      expect(loading()).toBe(true)
    })

    it('shows the module menu when the plugin depends on one missing from the list', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      axios.get.mockResolvedValue({ data: { data: [card('b'), direct('x', ['gone'])] } })
      await mount()
      expect(warn).toHaveBeenCalledWith('Could not open plugin x directly, so the module menu is shown instead.')
      expect(Object.keys(plugins.pending)).toEqual(['b'])
      expect(loading()).toBe(true)

      await arrive('b')
      await settle()
      expect(loading()).toBe(false)
      expect(cards()).toEqual(['b'])
      expect(replace).not.toHaveBeenCalled()
    })

    it('sends the legacy naits card to its own page once its dependencies load, without loading a naits script', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      axios.get.mockResolvedValue({ data: { data: [card('spatial'), direct('naits', ['spatial'])] } })
      await mount()
      expect(Object.keys(plugins.pending)).toEqual(['spatial'])

      await arrive('spatial')
      await settle()
      expect(replace).toHaveBeenCalledWith(expect.stringMatching(/\/naits\/index\.html$/))
      expect(plugins.pending).toEqual({})
      expect(loading()).toBe(true)
      expect(warn).not.toHaveBeenCalled()
    })

    it('shows the module menu when a dependency is missing only from a later round', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      axios.get.mockResolvedValue({ data: { data: [card('a'), direct('x', ['a', 'gone'])] } })
      await mount()
      await arrive('a')
      await settle()
      expect(loading()).toBe(false)
      expect(cards()).toEqual(['a'])
      expect(replace).not.toHaveBeenCalled()
    })

    it("shows the module menu when a dependency's script fails", async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      axios.get.mockResolvedValue({ data: { data: [card('a'), direct('x', ['a']), card('b')] } })
      await mount()
      await fail('a')
      await settle()
      expect(Object.keys(plugins.pending).sort()).toEqual(['a', 'b'])

      await fail('a')
      await arrive('b')
      await settle()
      expect(plugins.pending).toEqual({})
      expect(loading()).toBe(false)
      expect(cards()).toEqual(['b'])
      expect(replace).not.toHaveBeenCalled()
    })
  })

  it('drops Loading when the card list fails, and alerts', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('Network Error')
    axios.get.mockRejectedValue(error)
    await mount()
    expect(loading()).toBe(false)
    expect(alertUserResponse).toHaveBeenCalledWith({ response: error })
  })
})
