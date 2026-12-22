// @vitest-environment happy-dom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GridLoader, LOADER_DELAY_MS, PanelLoader } from '../../../../frontend/components/User Management/People/Loader'

const messages = { 'perun.people.loading': 'Loading...' }
const columns = [{ key: 'NAME', name: 'Name' }, { key: 'STATUS', name: 'Status', width: 130 }]
let root
let host

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('innerHeight', 1000)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const render = (element) => act(() => root.render(h(IntlProvider, { locale: 'en', messages }, element)))
const wait = (ms) => act(() => vi.advanceTimersByTime(ms))

it('holds its place but shows nothing until the delay has passed', () => {
  render(h(PanelLoader))
  wait(LOADER_DELAY_MS - 1)
  const status = host.querySelector('[role=status]')
  expect(status.textContent).toBe('')
  expect(status.style.minHeight).toBe('175px')
  wait(1)
  expect(status.textContent).toBe('Loading...')
  expect(status.className).toBe('people-loader')
})

it("draws the grid's columns at the grid's height, with rows of its own", () => {
  render(h(GridLoader, { columns, heightRatio: 0.65 }))
  const loader = host.querySelector('.people-grid-loader')
  expect(loader.style.visibility).toBe('hidden')
  wait(LOADER_DELAY_MS)
  expect(loader.style.visibility).toBe('')
  expect(host.querySelector('[role=status]').textContent).toBe('Loading...')
  expect([...host.querySelectorAll('.perun-grid-header-cell')].map(cell => cell.textContent)).toEqual(['Name', 'Status'])
  expect(host.querySelector('.perun-grid').style.height).toBe('650px')
  expect(host.querySelectorAll('.people-skeleton-row')).toHaveLength(18)
  expect(host.querySelector('.perun-grid-row')).toBeNull()
})
