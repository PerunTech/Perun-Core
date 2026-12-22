// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import TanStackGridBody from '../../../../frontend/elements/grid/body/TanStackGridBody'
import { tickRows, untickRows } from '../../../../frontend/elements/grid/logic/rows'

vi.mock('../../../../frontend/elements', () => ({ Icon: () => null }))

const columns = [{ key: 'A.PKID', name: 'PKID' }, { key: 'A.EAR_TAG', name: 'Ear tag' }]
const rows = [1, 2, 3].map((id) => ({ 'A.PKID': id, 'A.EAR_TAG': `GE-${id}` }))

describe('TanStackGridBody selection', () => {
  let root
  let host
  let deselected
  let selected

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // happy-dom lays nothing out, and the virtualizer draws only the rows that fit its viewport
    vi.spyOn(window.HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function () {
      return this.classList.contains('perun-grid-viewport') ? 1000 : 0
    })
    deselected = []
    selected = []
  })

  afterEach(() => {
    act(() => root?.unmount())
    host?.remove()
  })

  // Keeps the selection as GenericGrid does.
  function Harness({ single, initial }) {
    const [state, setState] = useState({ selectedKeys: initial, selectedRowData: [] })
    return h(TanStackGridBody, {
      rows,
      rowKey: 'A.PKID',
      columns,
      height: 400,
      selection: {
        selectedKeys: state.selectedKeys,
        single,
        onRowsSelected: (ticked) => {
          selected.push(ticked.map(({ row }) => row['A.PKID']))
          setState((current) => tickRows(current, ticked, 'A.PKID'))
        },
        onRowsDeselected: (unticked) => {
          deselected.push(unticked.map(({ row }) => row['A.PKID']))
          setState((current) => untickRows(current, unticked, 'A.PKID'))
        }
      }
    })
  }

  const mount = (props) => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => root.render(h(Harness, { initial: [], ...props })))
  }

  const inputs = () => [...host.querySelectorAll('[data-part="select"] input')]
  const checked = () => inputs().map((input) => input.checked)

  it('draws a radio per row and no select-all in single mode', () => {
    mount({ single: true })
    expect(inputs().map((input) => input.type)).toEqual(['radio', 'radio', 'radio'])
    expect(host.querySelector('.perun-grid-header-cell--select input')).toBeNull()
    expect(host.querySelector('[role="grid"]').getAttribute('aria-multiselectable')).toBeNull()
  })

  it('clears the row picked before when another is picked', () => {
    mount({ single: true })
    act(() => inputs()[0].click())
    expect(checked()).toEqual([true, false, false])
    act(() => inputs()[2].click())
    expect(checked()).toEqual([false, false, true])
    expect(selected).toEqual([[1], [3]])
    expect(deselected).toEqual([[1]])
  })

  it('keeps one row of a selection made elsewhere once another is picked', () => {
    mount({ single: true, initial: [1, 2] })
    act(() => inputs()[2].click())
    expect(checked()).toEqual([false, false, true])
    expect(deselected).toEqual([[1, 2]])
  })

  it('keeps the checkboxes and select-all otherwise', () => {
    mount({ single: false })
    expect(inputs().map((input) => input.type)).toEqual(['checkbox', 'checkbox', 'checkbox'])
    act(() => inputs()[0].click())
    act(() => inputs()[2].click())
    expect(checked()).toEqual([true, false, true])
    expect(host.querySelector('.perun-grid-header-cell--select input[type="checkbox"]')).not.toBeNull()
  })
})
