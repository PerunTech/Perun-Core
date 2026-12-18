// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import axios from 'axios'
import DocumentAttachments from '../../frontend/elements/DocumentAttachments'

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const owner = { session: 'session', context: 'test-documents', table: 'TEST', objectId: '42' }
const endpoint = '/services/WsDocumentAttachments/session/test-documents/TEST/42'
const doc = { code: 'REPORT', label: 'Report', required: true, upload: true, replace: true, files: [] }
let root
let container

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  window.server = '/services'
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  delete window.server
})

async function chooseFile(file) {
  const input = container.querySelector('input[type=file]')
  Object.defineProperty(input, 'files', { configurable: true, value: [file] })
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })))
}

it('replaces a configured file and refreshes the list', async () => {
  const saved = { id: '19', name: 'before.pdf' }
  axios.get.mockResolvedValueOnce({ data: [{ ...doc, files: [saved] }] })
    .mockResolvedValueOnce({ data: [{ ...doc, files: [{ ...saved, name: 'after.pdf' }] }] })
  axios.post.mockResolvedValue({ status: 204, data: '' })

  await act(async () => root.render(createElement(DocumentAttachments, owner)))
  expect(container.querySelector('a').getAttribute('href')).toBe(endpoint + '/REPORT/19')
  expect(container.querySelector('[aria-expanded="false"]').textContent).toBe('Preview')
  await chooseFile(new File(['signed'], 'after.pdf'))

  expect(axios.get).toHaveBeenCalledTimes(2)
  const [url, body] = axios.post.mock.calls[0]
  expect(url).toBe(endpoint + '/REPORT')
  expect(body.get('replaceId')).toBe('19')
  expect(body.get('file').name).toBe('after.pdf')
  expect(container.querySelector('a').textContent).toBe('after.pdf')
})

it('shows related files without changing the owning record upload into a replacement', async () => {
  const onUpload = vi.fn()
  const href = '/services/related/200'
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, documents: [doc], onUpload,
    documentOptions: () => ({ relatedFiles: [{ href, name: 'from-group.pdf', source: 'Group' }] }),
  })))

  expect(axios.get).not.toHaveBeenCalled()
  expect(container.querySelector('a').getAttribute('href')).toBe(href)
  const file = new File(['scan'], 'this-sample.pdf')
  await chooseFile(file)
  expect(onUpload).toHaveBeenCalledWith('REPORT', file, undefined)
})

it('keeps download and preview available in read-only mode', async () => {
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, readOnly: true, documents: [{ ...doc, files: [{ id: '19', name: 'signed.pdf' }] }],
  })))

  expect(container.querySelector('a').textContent).toBe('signed.pdf')
  expect(container.querySelector('button').textContent).toBe('Preview')
  expect(container.querySelector('input[type=file]')).toBeNull()
})

it('shows print only where a configured path resolves inside the services root', async () => {
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner,
    documents: [
      { ...doc, printTemplatePath: '/WsReport/template/%TOKEN%/%OBJECT_ID%' },
      { ...doc, code: 'NO_TEMPLATE' },
      { ...doc, code: 'OUTSIDE_SERVICES', printTemplatePath: '/Reports/../../outside' },
    ],
  })))

  const links = container.querySelectorAll('a')
  expect(links).toHaveLength(1)
  expect(links[0].textContent).toBe('Print template')
  expect(new URL(links[0].href).pathname).toBe('/services/WsReport/template/session/42')
})
