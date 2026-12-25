// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../../frontend/elements', () => ({ Icon: () => null }))
vi.mock('../../../frontend/functions/utils', () => ({ getServerOrigin: () => 'http://backend' }))
vi.mock('../../../frontend/routes/PluginManager', () => ({ pluginManager: { getRegistry: () => ({}) } }))

import ModuleCards from '../../../frontend/components/Menus/ModuleCards'

const module = (id, text = null) => ({ id, title: `The ${id}`, text, imgPath: `/${id}.svg` })

describe('ModuleCards', () => {
  let root
  let host

  const all = (selector) => [...host.querySelectorAll(selector)]
  const links = () => all('.module-home-link').map((a) => a.id)
  const mount = (modules, locale = 'en-US') => act(() => root.render(
    h(IntlProvider, { key: locale, locale, messages: {}, onError: () => {} }, h(MemoryRouter, null, h(ModuleCards, { modules })))
  ))

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    window.moduleHome = { title: 'Registry', subtitle: { 'en-US': 'Animal registry', 'ka-GE': 'რეესტრი' } }
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    delete window.moduleHome
  })

  it('draws the classic cards when the assets do not set window.moduleHome', () => {
    delete window.moduleHome
    mount([module('naits', 'All of it'), module('farm')])
    expect(all('.module-home')).toEqual([])
    expect(all('#mainGrid > .moduleCard').map((a) => [a.id, a.getAttribute('href'), a.querySelector('.cardBody').title, a.querySelector('img').getAttribute('src')])).toEqual([
      ['naits', `${window.location.origin}/naits/index.html`, 'All of it', 'http://backend/naits.svg'],
      ['farm', '/main/farm', '', 'http://backend/farm.svg']
    ])
  })

  it('lists the modules in the order the server sent them', () => {
    localStorage.setItem('bundleStorage', JSON.stringify([module('naits'), module('farm'), module('perun-core')]))
    mount([module('naits'), module('perun-core'), module('farm')])
    expect(links()).toEqual(['naits', 'farm', 'perun-core'])
  })

  it('shows a description, and nothing for a missing one or a label code', () => {
    mount([module('a', 'What it is for'), module('b'), module('c', 'perun.plugin.c')])
    expect(all('.module-home-link').map((a) => a.querySelector('.module-home-description')?.textContent)).toEqual(['What it is for', undefined, undefined])
  })

  it('has the Open button only for a single module', () => {
    mount([module('farm'), module('herd')])
    expect(all('.module-home-list.single')).toEqual([])
    expect(all('.module-home-go').map((el) => el.textContent)).toEqual(['', ''])
    mount([module('farm')])
    expect(all('.module-home-list.single')).toHaveLength(1)
    expect(all('.module-home-go').map((el) => el.textContent)).toEqual(['Open'])
  })

  it("names the product in the screen's language, or else in the first one given", () => {
    const names = () => all('.module-home-photo > *').map((el) => el.textContent)
    mount([module('farm')])
    expect(names()).toEqual(['Registry', 'Animal registry'])
    mount([module('farm')], 'ka-GE')
    expect(names()).toEqual(['Registry', 'რეესტრი'])
    mount([module('farm')], 'mk-MK')
    expect(names()).toEqual(['Registry', 'Animal registry'])
    window.moduleHome = { title: 'Registry' }
    mount([module('farm')], 'en-GB')
    expect(names()).toEqual(['Registry'])
  })
})
