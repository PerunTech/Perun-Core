// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, Component, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { legacy_createStore as createStore } from 'redux'

const holder = vi.hoisted(() => ({ store: null }))

vi.mock('../../frontend/model', () => ({ store: { dispatch: (action) => holder.store.dispatch(action) } }))
vi.mock('../../frontend/loadConfiguration/loadConfiguration', () => ({ loadConfiguration: vi.fn() }))
vi.mock('../../frontend/components/ComponentsIndex', async () => {
  const { createElement } = await import('react')
  return { Loading: () => createElement('div', { className: 'fade-wrapper' }) }
})

import { Configurator } from '../../frontend/loadConfiguration/Configurator'
import { loadConfiguration } from '../../frontend/loadConfiguration/loadConfiguration'

const reducer = (state, action) => action.type === 'ADD_CONFIGURATION'
  ? { ...state, configurator: { configuration: { ...state.configurator.configuration, [action.name]: action.data } } }
  : state

describe('Configurator', () => {
  let root
  let host
  let mounts

  class Child extends Component {
    componentDidMount () { mounts++ }
    render () { return h('p', null, this.props.configuration?.title) }
  }

  const mount = (configuration = {}) => {
    holder.store = createStore(reducer, { configurator: { configuration }, security: { svSession: 'sid' } })
    act(() => root.render(h(Provider, { store: holder.store }, h(Configurator, { type: 'MODULE_MENU' }, h(Child)))))
  }
  const configurationIn = (title) => act(() => holder.store.dispatch({ type: 'ADD_CONFIGURATION', name: 'MODULE_MENU', data: { title } }))

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mounts = 0
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('shows Loading, not its child, until the configuration is in, then mounts the child once', () => {
    mount()
    expect(loadConfiguration).toHaveBeenCalledWith('MODULE_MENU', undefined)
    expect(host.querySelector('.fade-wrapper')).not.toBeNull()
    expect(mounts).toBe(0)

    configurationIn('menu')
    expect(host.querySelector('.fade-wrapper')).toBeNull()
    expect(host.textContent).toBe('menu')
    expect(mounts).toBe(1)
  })

  it('waits for a fresh configuration when the store still holds an earlier one', () => {
    mount({ MODULE_MENU: { title: 'earlier' } })
    expect(host.querySelector('.fade-wrapper')).not.toBeNull()
    expect(mounts).toBe(0)

    configurationIn('fresh')
    expect(host.textContent).toBe('fresh')
    expect(mounts).toBe(1)
  })
})
