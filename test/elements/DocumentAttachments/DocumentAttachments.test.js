// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import axios from 'axios'
import DocumentAttachments from '../../../frontend/elements/DocumentAttachments'

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const owner = { session: 'session', context: 'test-documents', table: 'TEST', objectId: '42' }
const endpoint = '/services/WsDocumentAttachments/session/test-documents/TEST/42'
const doc = { code: 'REPORT', label: 'Report', required: true, upload: true, replace: true, files: [] }
const label = (key) => 'perun.document_attachments.' + key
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

async function chooseFile(file, index = 0) {
  const input = container.querySelectorAll('input[type=file]')[index]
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
  expect(container.querySelector('[aria-expanded="false"]').textContent).toBe(label('preview_document'))
  await chooseFile(new File(['signed'], 'after.pdf'))

  expect(axios.get).toHaveBeenCalledTimes(2)
  const [url, body] = axios.post.mock.calls[0]
  expect(url).toBe(endpoint + '/REPORT')
  expect(body.get('replaceId')).toBe('19')
  expect(body.get('file').name).toBe('after.pdf')
  expect(container.querySelector('a').textContent).toBe('after.pdf')
})

it('takes its texts from the loaded labels and shows the code of a missing one', async () => {
  axios.get.mockResolvedValueOnce({ data: [doc] })
  const messages = { [label('documents')]: 'Scans', [label('attach_scan')]: 'Attach a scan' }
  await act(async () => root.render(createElement(IntlProvider, { locale: 'en', messages, onError: () => {} },
    createElement(DocumentAttachments, owner))))

  expect(container.querySelector('h2').textContent).toBe('Scans')
  expect(container.querySelector('button').textContent).toBe('Attach a scan')
  expect(container.querySelector('li p').textContent).toBe(label('missing_required'))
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

it('offers no upload in an embedded list without an upload handler', async () => {
  await act(async () => root.render(createElement(DocumentAttachments, { ...owner, documents: [doc] })))

  expect(container.querySelector('input[type=file]')).toBeNull()
  expect(container.querySelector('button')).toBeNull()
})

it.each([
  [403, 'upload_forbidden'],
  [404, 'upload_missing'],
  [409, 'upload_conflict'],
  [413, 'file_too_large'],
  [500, 'file_save_failed'],
])('says why the server refused an upload with %i', async (status, key) => {
  axios.get.mockResolvedValueOnce({ data: [doc] })
  axios.post.mockRejectedValue({ response: { status } })

  await act(async () => root.render(createElement(DocumentAttachments, owner)))
  await chooseFile(new File(['scan'], 'scan.pdf'))

  expect(container.querySelector('[role=alert]').textContent).toBe(label(key))
  expect(container.querySelector('button').disabled).toBe(false)
})

it.each([
  [0, 'file_empty'],
  [25 * 1024 * 1024 + 1, 'file_too_large'],
])('refuses a file of %i bytes without sending it', async (size, key) => {
  axios.get.mockResolvedValueOnce({ data: [doc] })
  const file = new File([], 'scan.pdf')
  Object.defineProperty(file, 'size', { value: size })

  await act(async () => root.render(createElement(DocumentAttachments, owner)))
  await chooseFile(file)

  expect(axios.post).not.toHaveBeenCalled()
  expect(container.querySelector('[role=alert]').textContent).toBe(label(key))
})

it('retries a list that failed to load', async () => {
  axios.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [doc] })

  await act(async () => root.render(createElement(DocumentAttachments, owner)))
  expect(container.querySelector('[role=alert]').textContent).toBe(label('documents_failed'))
  await act(async () => container.querySelector('button').click())

  expect(container.querySelector('[role=alert]')).toBeNull()
  expect(container.querySelector('li strong').textContent).toBe('Report')
})

it('offers a retry when the list fails to reload after an upload', async () => {
  axios.get.mockResolvedValueOnce({ data: [doc] }).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ data: [{ ...doc, files: [{ id: '20', name: 'scan.pdf' }] }] })
  axios.post.mockResolvedValue({ status: 204, data: '' })

  await act(async () => root.render(createElement(DocumentAttachments, owner)))
  await chooseFile(new File(['scan'], 'scan.pdf'))
  expect(container.querySelector('li')).toBeNull()
  await act(async () => container.querySelector('button').click())

  expect(container.querySelector('a').textContent).toBe('scan.pdf')
})

it('renders the heading at the level asked for', async () => {
  axios.get.mockResolvedValueOnce({ data: [doc] })
  await act(async () => root.render(createElement(DocumentAttachments, { ...owner, heading: 'Scans', headingLevel: 3 })))

  expect(container.querySelector('h3').textContent).toBe('Scans')
  expect(container.querySelector('h2')).toBeNull()
})

it('lists a file without a name under the document label', async () => {
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, readOnly: true, documents: [{ ...doc, files: [{ id: '7', name: null }] }],
  })))

  const link = container.querySelector('a')
  expect(link.textContent).toBe('Report')
  expect(link.getAttribute('download')).toBe('')
  expect(container.querySelector('button')).toBeNull()
})

it('replaces one file of a document that holds several, and attaches only below its limit', async () => {
  const onUpload = vi.fn()
  const files = [{ id: '1', name: 'first.pdf' }, { id: '2', name: 'second.pdf' }]
  const render = (maxFiles) => act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, onUpload, documents: [{ ...doc, maxFiles, files }],
  })))
  const buttons = () => [...container.querySelectorAll('button')].map((button) => button.getAttribute('aria-label'))

  await render(3)
  const [preview, replace, attach] = ['preview_document', 'replace_scan', 'attach_scan'].map(label)
  expect(buttons()).toEqual([preview + ' · first.pdf', replace + ' · first.pdf', preview + ' · second.pdf',
    replace + ' · second.pdf', attach + ' · Report'])
  const file = new File(['scan'], 'new.pdf')
  await chooseFile(file, 1)
  expect(onUpload).toHaveBeenCalledWith('REPORT', file, '2')

  await render(2)
  expect(buttons()).not.toContain(attach + ' · Report')
})

it('refuses to preview a PDF without a PDF header', async () => {
  axios.get.mockResolvedValueOnce({ data: new Blob(['<html>']) })
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, readOnly: true, documents: [{ ...doc, files: [{ id: '19', name: 'signed.pdf' }] }],
  })))
  await act(async () => container.querySelector('button').click())

  expect(axios.get).toHaveBeenCalledWith(endpoint + '/REPORT/19', expect.objectContaining({ responseType: 'blob' }))
  expect(container.querySelector('[role=alert]').textContent).toBe(label('preview_failed'))
  expect(container.querySelector('iframe')).toBeNull()
})

it('previews an image from the downloaded file and frees it on close', async () => {
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  axios.get.mockResolvedValueOnce({ data: new Blob(['png']) })
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, readOnly: true, documents: [{ ...doc, files: [{ id: '19', name: 'scan.PNG' }] }],
  })))
  await act(async () => container.querySelector('button').click())

  expect(container.querySelector('img').getAttribute('src')).toBe('blob:preview')
  expect(create.mock.calls[0][0].type).toBe('image/png')
  await act(async () => container.querySelector('button').click())
  expect(container.querySelector('img')).toBeNull()
  expect(revoke).toHaveBeenCalledWith('blob:preview')
})

it('keeps download and preview available in read-only mode', async () => {
  await act(async () => root.render(createElement(DocumentAttachments, {
    ...owner, readOnly: true, documents: [{ ...doc, files: [{ id: '19', name: 'signed.pdf' }] }],
  })))

  expect(container.querySelector('a').textContent).toBe('signed.pdf')
  expect(container.querySelector('button').textContent).toBe(label('preview_document'))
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
  expect(links[0].textContent).toBe(label('print_template'))
  expect(new URL(links[0].href).pathname).toBe('/services/WsReport/template/session/42')
})
