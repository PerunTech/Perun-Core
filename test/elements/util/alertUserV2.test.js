import { describe, expect, it, vi } from 'vitest'

const fire = vi.hoisted(() => vi.fn(() => Promise.resolve({ isConfirmed: true })))
const DismissReason = vi.hoisted(() => ({ cancel: 'cancel', backdrop: 'backdrop', close: 'close', esc: 'esc', timer: 'timer' }))
vi.mock('sweetalert2', () => ({ default: { fire, DismissReason } }))
vi.mock('../../../frontend/functions/utils', () => ({
  isJSON: (value) => {
    if (typeof value === 'object') return value !== null
    try {
      const parsed = JSON.parse(value)
      return typeof parsed === 'object' && parsed !== null
    } catch {
      return false
    }
  }
}))

import { alertUserResponse, alertUserV2 } from '../../../frontend/elements/util/alertUserV2'
import { markReported } from '../../../frontend/functions/reportedErrors'

const failed = (status, data) => ({ response: { status, data, headers: {} } })
const closedWith = (dismiss) => fire.mockResolvedValueOnce({ isDismissed: true, dismiss })

describe('alertUserV2', () => {
  it('leaves out the options sweetalert2 rejects on a toast', () => {
    alertUserV2({ type: 'success', title: 'Saved', toast: true, allowOutsideClick: true, backdrop: false })

    const options = fire.mock.calls[0][0]
    expect(options).toMatchObject({ toast: true, title: 'Saved', icon: 'success' })
    for (const key of ['allowOutsideClick', 'heightAuto', 'backdrop']) expect(options).not.toHaveProperty(key)
  })

  it('keeps them on a dialog', () => {
    alertUserV2({ type: 'info', title: 'Note' })

    expect(fire).toHaveBeenCalledWith(expect.objectContaining({ allowOutsideClick: false, heightAuto: false, backdrop: true, toast: false }))
  })

  it('takes Esc on an alert with only OK as OK', async () => {
    const onConfirm = vi.fn()
    closedWith(DismissReason.esc)
    alertUserV2({ type: 'info', title: 'Saved', onConfirm })

    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())
  })

  it('takes Esc as cancel when there is something to cancel', async () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    closedWith(DismissReason.esc)
    alertUserV2({ type: 'warning', title: 'Delete?', onConfirm, showCancel: true, onCancel })

    await vi.waitFor(() => expect(onCancel).toHaveBeenCalledOnce())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('does not confirm for an alert its timer closed', async () => {
    const onConfirm = vi.fn()
    closedWith(DismissReason.timer)
    alertUserV2({ type: 'success', title: 'Saved', timer: 1000, onConfirm })
    await new Promise(resolve => setTimeout(resolve))

    expect(onConfirm).not.toHaveBeenCalled()
  })
})

describe('alertUserResponse', () => {
  it("shows the server's title and message for a failure", async () => {
    const onConfirm = vi.fn()
    alertUserResponse({ response: failed(500, { title: 'Save failed', message: 'Try again' }), onConfirm })

    expect(fire).toHaveBeenCalledWith(expect.objectContaining({ icon: 'error', title: 'Save failed', text: 'Try again' }))
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())
  })

  it('takes Esc as OK', async () => {
    const onConfirm = vi.fn()
    closedWith(DismissReason.esc)
    alertUserResponse({ response: { data: { type: 'SUCCESS', title: 'Saved' } }, onConfirm })

    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())
  })

  it('stays quiet for a failure the interceptor has shown, however the caller passes it on', () => {
    const error = failed(401, { title: 'Session expired' })
    markReported(error)
    const onConfirm = vi.fn()

    alertUserResponse({ response: error, onConfirm })
    alertUserResponse({ response: error.response, type: 'error' })
    alertUserResponse({ response: error.response.data })

    expect(fire).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
