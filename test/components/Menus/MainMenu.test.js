// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { legacy_createStore as createStore } from 'redux'

const navbar = vi.hoisted(() => ({ props: null }))

vi.mock('axios', () => ({ default: { get: vi.fn() } }))
vi.mock('../../../frontend/client', () => ({ changeLanguageAndLocale: vi.fn() }))
vi.mock('../../../frontend/model', () => ({ store: { dispatch: vi.fn() }, logoutUser: vi.fn(), isValidObject: () => false }))
vi.mock('../../../frontend/elements', () => ({ alertUserResponse: vi.fn() }))
vi.mock('../../../frontend/config', () => ({ svConfig: { restSvcBaseUrl: '', triglavRestVerbs: { GET_CONFIGURATION_MODULE_DB: '/cards/' } } }))
vi.mock('../../../frontend/functions/utils', () => ({ getServerOrigin: () => '' }))
vi.mock('../../../frontend/components/Logon/utils', () => ({ submitForm: vi.fn() }))
vi.mock('../../../frontend/components/Loading/Loading', () => ({ default: () => null }))
vi.mock('../../../frontend/components/Navbar/PerunNavbar', () => ({ default: (props) => { navbar.props = props; return null } }))
vi.mock('../../../frontend/routes/PluginManager', () => ({ pluginManager: { getRegistry: () => ({}) } }))

import axios from 'axios'
import { changeLanguageAndLocale } from '../../../frontend/client'
import MainMenu from '../../../frontend/components/Menus/MainMenu'

describe('MainMenu', () => {
  let root
  let host
  let steps
  let answerCards

  const storedTitles = () => JSON.parse(localStorage.getItem('bundleStorage')).map((el) => el.title)
  const toGeorgian = () => act(async () => { navbar.props.changeLang('ka-GE', 'ka_GE') })

  beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    localStorage.setItem('bundleStorage', JSON.stringify([{ id: 'farms', title: 'Farms' }]))
    vi.stubGlobal('fetch', () => Promise.resolve({ json: () => [] }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    steps = []
    answerCards = () => Promise.resolve({ data: { data: [{ id: 'farms', title: 'ფერმები' }] } })
    axios.get.mockImplementation((url) => {
      if (url.includes('/i18n/')) steps.push('server language')
      if (url === '/cards/sid') {
        steps.push('modules')
        return answerCards()
      }
      return Promise.resolve({ data: {} })
    })
    changeLanguageAndLocale.mockImplementation(() => steps.push('page language'))
    host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
    const state = createStore((s) => s, { security: { svSession: 'sid' }, userInfo: {} })
    await act(async () => root.render(h(Provider, { store: state }, h(MainMenu))))
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('stores the modules named in the new language before the page changes to it', async () => {
    await toGeorgian()
    expect(steps).toEqual(['server language', 'modules', 'page language'])
    expect(storedTitles()).toEqual(['ფერმები'])
    expect(changeLanguageAndLocale).toHaveBeenCalledWith('ka-GE', 'ka_GE')
  })

  it.each([
    ['the request fails', () => Promise.reject(new Error('Network Error'))],
    ['the server answers without modules', () => Promise.resolve({ data: { type: 'ERROR', data: {} } })],
  ])('changes the language and keeps the stored modules when %s', async (_, answer) => {
    answerCards = answer
    await toGeorgian()
    expect(steps.at(-1)).toBe('page language')
    expect(storedTitles()).toEqual(['Farms'])
  })
})
