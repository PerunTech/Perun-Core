// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import { keepEscapeInAlerts } from '../../frontend/functions/alertEscape'

const pressEscape = (target) => target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

describe('keepEscapeInAlerts', () => {
  let modal, modalEsc

  beforeAll(() => keepEscapeInAlerts())

  afterEach(async () => {
    document.removeEventListener('keydown', modalEsc)
    modal.remove()
    Swal.close()
    await vi.waitFor(() => expect(document.body.classList.contains('swal2-shown')).toBe(false))
  })

  const openModal = () => {
    modal = document.body.appendChild(document.createElement('div'))
    modalEsc = vi.fn()
    document.addEventListener('keydown', modalEsc)
  }

  it('gives an Esc pressed outside an open alert to the alert alone', async () => {
    openModal()
    const result = Swal.fire({ title: 'Saved', heightAuto: false })
    pressEscape(modal)
    await expect(result).resolves.toMatchObject({ isDismissed: true, dismiss: Swal.DismissReason.esc })
    expect(modalEsc).not.toHaveBeenCalled()
  })

  it('keeps it from the page when the alert does not close on Esc', async () => {
    openModal()
    const didClose = vi.fn()
    Swal.fire({ title: 'Saved', heightAuto: false, allowEscapeKey: false, didClose })
    pressEscape(modal)
    pressEscape(document.body)
    expect(modalEsc).not.toHaveBeenCalled()
    expect(didClose).not.toHaveBeenCalled()
  })

  it('leaves Esc alone while a toast is shown', () => {
    openModal()
    Swal.fire({ title: 'Saved', toast: true, showConfirmButton: false })
    pressEscape(modal)
    expect(modalEsc).toHaveBeenCalledTimes(1)
  })

  it('leaves Esc alone with no alert open', () => {
    openModal()
    pressEscape(modal)
    expect(modalEsc).toHaveBeenCalledTimes(1)
  })
})
