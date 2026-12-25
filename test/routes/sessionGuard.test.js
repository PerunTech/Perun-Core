// @vitest-environment happy-dom
import { act, createElement as h, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider, connect } from 'react-redux'
import { Redirect, Route, Router, Switch } from 'react-router-dom'
import { createMemoryHistory } from 'history'
import { createStore } from 'redux'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('../../frontend/model', () => ({ svSessionRegxp: value => /^s\d$/.test(value) }))
vi.mock('../../frontend/components/Loading/Loading', () => ({ default: () => 'loading' }))
import { behindSession } from '../../frontend/routes/sessionGuard'

const fetched = []
const Screen = connect(state => ({ svSession: state.security.svSession }))(({ svSession }) => {
  useEffect(() => { fetched.push(svSession) }, [svSession])
  return 'screen'
})
let root
let host
let store

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  fetched.length = 0
  host = document.createElement('div')
  root = createRoot(host)
  store = createStore((state, action) => action.security ? { security: action.security } : state, { security: { svSession: 's1' } })
})

afterEach(() => act(() => root.unmount()))

const open = (at, path = at) => {
  const history = createMemoryHistory({ initialEntries: [at] })
  act(() => root.render(h(Provider, { store }, h(Router, { history }, h(Switch, null,
    h(Redirect, { exact: true, from: '/', to: '/home/login' }),
    h(Route, { path, render: props => behindSession(path, h(Screen, props)) }),
    h(Route, { path: '/home/login', render: () => 'sign in' }))))))
  return history
}
const security = (value) => act(() => { store.dispatch({ type: 'set', security: value }) })

it.each(['/main', '/main/farm', '/main/farm/12/animals'])('draws %s with a session', (at) => {
  open(at)
  expect(host.textContent).toBe('screen')
})

it('takes the screen away while a logout runs, before it can fetch without a session', () => {
  open('/main/farm')
  security({ svSession: undefined, isBusy: true })
  expect(host.textContent).toBe('loading')
  expect(fetched).toEqual(['s1'])
})

it('goes to the login page once the session is gone', () => {
  const history = open('/main/farm')
  security({ svSession: undefined, isBusy: false })
  expect(history.location.pathname).toBe('/home/login')
  expect(host.textContent).toBe('sign in')
  expect(fetched).toEqual(['s1'])
})

it('keeps the screen mounted when the session is replaced by another', () => {
  open('/main/farm')
  security({ svSession: 's2' })
  expect(host.textContent).toBe('screen')
  expect(fetched).toEqual(['s1', 's2'])
})

it.each(['/home/recover', '/mainframe'])('leaves %s open to anyone', (at) => {
  store.dispatch({ type: 'set', security: {} })
  open(at)
  expect(host.textContent).toBe('screen')
})

it('reads every path of a route that has several', () => {
  store.dispatch({ type: 'set', security: {} })
  const history = open('/main/farm', ['/main/farm', '/main/registry'])
  expect(history.location.pathname).toBe('/home/login')
})
