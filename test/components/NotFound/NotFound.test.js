// @vitest-environment happy-dom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { Redirect, Route, Router, Switch } from 'react-router-dom'
import { createMemoryHistory } from 'history'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('../../../frontend/elements', () => ({ Icon: () => null }))
import NotFound from '../../../frontend/components/NotFound/NotFound'

const messages = {
  'perun.main.not_found_title': 'Page not found',
  'perun.main.not_found_text': 'No page here.',
  'perun.main.not_found_btn': 'Go to the main screen',
  'perun.main.not_found_back': 'Go back'
}
let root
let host

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  document.body.innerHTML = '<div id="identificationScreen"></div><div id="app"></div>'
  host = document.getElementById('app')
  root = createRoot(host)
})

afterEach(() => act(() => root.unmount()))

const open = (...entries) => {
  const history = createMemoryHistory({ initialEntries: entries, initialIndex: entries.length - 1 })
  act(() => root.render(h(IntlProvider, { locale: 'en', messages }, h(Router, { history }, h(Switch, null,
    h(Redirect, { exact: true, from: '/', to: '/home/login' }),
    h(Route, { path: '/home/login', render: () => 'sign in' }),
    h(Route, { path: '/main', exact: true, render: () => 'main' }),
    h(Route, { component: NotFound }))))))
  return history
}

it('shows the address that was opened and leaves it in place', () => {
  const history = open('/main/no-such-page/42?tab=x')
  expect(host.querySelector('h1').textContent).toBe('Page not found')
  expect(host.querySelector('.not-found-address').textContent).toBe('#/main/no-such-page/42?tab=x')
  expect(history.location.pathname).toBe('/main/no-such-page/42')
  expect(document.getElementById('identificationScreen').innerText).toBe('Page not found')
})

it('shows no address on /404', () => {
  open('/404')
  expect(host.querySelector('h1')).not.toBeNull()
  expect(host.querySelector('.not-found-address')).toBeNull()
})

it('links to the main screen', () => {
  const history = open('/nowhere')
  act(() => host.querySelector('a.not-found-btn').click())
  expect(history.location.pathname).toBe('/home/login')
})

it('goes back to the page before', () => {
  vi.spyOn(window.history, 'length', 'get').mockReturnValue(2)
  const history = open('/main', '/nowhere')
  act(() => host.querySelector('.not-found-back').click())
  expect(history.location.pathname).toBe('/main')
  expect(host.textContent).toBe('main')
})

it('offers no way back in a tab that opened here', () => {
  vi.spyOn(window.history, 'length', 'get').mockReturnValue(1)
  open('/nowhere')
  expect(host.querySelector('.not-found-back')).toBeNull()
})
