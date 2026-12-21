import React, { useContext, useEffect, useRef, useState } from 'react'
import { IntlContext } from 'react-intl'
import axios from 'axios'

const previewMimeTypes = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }

// WsDocumentAttachments' MAX_UPLOAD_BYTES
const maxUploadBytes = 25 * 1024 * 1024
const uploadErrors = { 403: 'upload_forbidden', 404: 'upload_missing', 409: 'upload_conflict', 413: 'file_too_large' }

const flexRow = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '.25rem .55rem' }
const layout = {
  list: { listStyle: 'none', padding: 0, margin: 0 },
  row: { ...flexRow, justifyContent: 'space-between' },
  text: { minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' },
  file: flexRow,
  actions: flexRow,
  preview: { flexBasis: '100%' },
  pdf: { display: 'block', width: '100%', height: 'min(65vh, 740px)' },
  image: { display: 'block', maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain', margin: 'auto' },
}

const responseData = ({ data }) => {
  if (['ERROR', 'FAIL', 'FAILURE', 'EXCEPTION'].includes(data?.type?.toUpperCase?.())) throw new Error(data.type)
  return data
}

const fileSuffix = (name) => /\.([^.]+)$/.exec(String(name ?? ''))?.[1].toLowerCase()

export const documentAttachments = {
  endpoint({ session, context, table, objectId }) {
    const path = [session, context, table, objectId].map(encodeURIComponent).join('/')
    return window.server + '/WsDocumentAttachments/' + path
  },
  fileUrl(endpoint, code, id) {
    return endpoint + '/' + encodeURIComponent(code) + '/' + encodeURIComponent(id)
  },
  async list(endpoint, signal) {
    const documents = await axios.get(endpoint, { signal }).then(responseData)
    if (!Array.isArray(documents)) throw new Error('Not a document list')
    return documents
  },
  upload(endpoint, code, file, replaceId, signal) {
    const form = new FormData()
    form.append('file', file)
    if (replaceId != null) form.append('replaceId', replaceId)
    return axios.post(endpoint + '/' + encodeURIComponent(code), form, { signal }).then(responseData)
  },
}

function templateUrl(path, session, objectId) {
  if (typeof path !== 'string' || !/^\/[a-z]/i.test(path) || /[\\\p{Cc}]/u.test(path)) return undefined

  // Configuration stores a path relative to the Perun services root.
  const base = new URL(window.server.replace(/\/+$/, '') + '/', window.location.href)
  const resolved = new URL(path.slice(1)
    .replace(/%TOKEN%/g, encodeURIComponent(session))
    .replace(/%OBJECT_ID%/g, encodeURIComponent(objectId)), base)
  if (resolved.origin === base.origin && resolved.pathname.startsWith(base.pathname)) return resolved.href
  return undefined
}

function AttachmentPreview({ name, mime, url, label }) {
  const [preview, setPreview] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl
    axios.get(url, { signal: controller.signal, responseType: 'blob' }).then(async ({ data }) => {
      if (!(data instanceof Blob) || !data.size) throw new Error('Empty attachment')
      if (mime === previewMimeTypes.pdf && !(await data.slice(0, 1024).text()).includes('%PDF-')) {
        throw new Error('Invalid PDF')
      }
      if (controller.signal.aborted) return
      objectUrl = URL.createObjectURL(data.slice(0, data.size, mime))
      setPreview(objectUrl)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, mime])

  if (failed) return <p role='alert'>{label('preview_failed')}</p>
  if (!preview) return <p role='status'>{label('preview_loading')}</p>
  return mime === previewMimeTypes.pdf
    ? <iframe className='document-attachments-pdf' style={layout.pdf} src={preview} title={name} />
    : <img className='document-attachments-image' style={layout.image} src={preview} alt={name}
      onError={() => setFailed(true)} />
}

function AttachmentPicker({ accept, text, subject, disabled, onSelect }) {
  const input = useRef(null)
  return <>
    <button type='button' className='btn btn-sm btn-outline-primary' disabled={disabled}
      aria-label={text + ' · ' + subject} onClick={() => input.current?.click()}>{text}</button>
    <input ref={input} type='file' hidden accept={accept} disabled={disabled} onChange={({ target }) => {
      const file = target.files[0]
      target.value = ''
      if (file) onSelect(file)
    }} />
  </>
}

function Attachment({ doc, endpoint, onUpload, options, busy, label, readOnly, printUrl }) {
  const [previewUrl, setPreviewUrl] = useState(null)
  const {
    required = doc.required, accept, previewImages = true, emptyText, title = doc.label,
    highlightEmpty = false, details, actions, uploadDisabled = false, hideUpload = false,
    relatedFiles = [], maxFiles = doc.maxFiles ?? 1, showPrintTemplate = true,
    attachText = label('attach_scan'), replaceText = label('replace_scan'),
    upload = onUpload && ((file, replaceId) => onUpload(doc.code, file, replaceId)),
  } = options || {}
  const mime = (name) => {
    const suffix = fileSuffix(name)
    const type = Object.prototype.hasOwnProperty.call(previewMimeTypes, suffix) ? previewMimeTypes[suffix] : undefined
    return type === previewMimeTypes.pdf || previewImages ? type : undefined
  }
  const fileName = (file) => file.name || doc.label
  const href = (file) => file.href ?? documentAttachments.fileUrl(endpoint, doc.code, file.id)
  const files = [...doc.files, ...relatedFiles]
  const preview = files.find((file) => href(file) === previewUrl && mime(file.name))
  const firstFile = doc.files[0]
  const canWrite = !readOnly && !hideUpload && typeof upload === 'function'
  const picker = (file) => <AttachmentPicker accept={accept} disabled={busy || uploadDisabled}
    text={file ? replaceText : attachText} subject={doc.files.length > 1 && file ? fileName(file) : doc.label}
    onSelect={(selection) => {
      if (file && href(file) === previewUrl) setPreviewUrl(null)
      upload(selection, file?.id)
    }} />
  return <li className='document-attachments-row' style={layout.row}>
    <div style={layout.text}>
      <strong>{title}</strong>
      {files.length > 0 ? files.map((file) => {
        const url = href(file)
        const open = previewUrl === url
        const previewLabel = label(open ? 'close_preview' : 'preview_document')
        return <div className='document-attachments-file' style={layout.file} key={url}>
          <a href={url} download={file.name || true}>{fileName(file)}</a>
          {file.source && <small>{file.source}</small>}
          {mime(file.name) && <button type='button' className='btn btn-sm btn-outline-primary'
            aria-label={previewLabel + ' · ' + fileName(file)} aria-expanded={open}
            onClick={() => setPreviewUrl(open ? null : url)}>{previewLabel}</button>}
          {canWrite && doc.replace && doc.files.length > 1 && !file.href && picker(file)}
        </div>
      }) : <p className={highlightEmpty ? 'document-attachments-placeholder' : undefined}>
        {emptyText ?? label(required ? 'missing_required' : 'no_document')}
      </p>}
      {details}
    </div>
    <div className='document-attachments-actions' style={layout.actions}>
      {showPrintTemplate && printUrl && <a className='btn btn-sm btn-outline-secondary' href={printUrl}
        target='_blank' rel='noopener noreferrer' aria-label={label('print_template') + ' · ' + doc.label}>
        {label('print_template')}
      </a>}
      {actions}
      {canWrite && doc.upload && doc.files.length < maxFiles && picker()}
      {canWrite && doc.replace && doc.files.length === 1 && picker(firstFile)}
    </div>
    {preview && <div className='document-attachments-preview' style={layout.preview}>
      <AttachmentPreview key={previewUrl} name={fileName(preview)} mime={mime(preview.name)} url={previewUrl}
        label={label} />
    </div>}
  </li>
}

function AttachmentList({ documents, endpoint, documentOptions, onUpload, busy, label, readOnly, printUrl }) {
  return <ul className='document-attachments' style={layout.list}>
    {documents.map((doc) => <Attachment key={doc.code} doc={doc} endpoint={endpoint}
      options={documentOptions?.(doc)} onUpload={onUpload} busy={busy} label={label} readOnly={readOnly}
      printUrl={printUrl(doc.printTemplatePath)} />)}
  </ul>
}

function ConfiguredAttachments({ endpoint, heading, headingLevel = 2, label, ...options }) {
  const [documents, setDocuments] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const request = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    request.current = signal
    documentAttachments.list(endpoint, signal).then((data) => {
      if (!signal.aborted) setDocuments(data)
    }).catch(() => {
      if (!signal.aborted) setError('documents_failed')
    })
    return () => controller.abort()
  }, [endpoint, attempt])

  const retry = () => {
    setError('')
    setAttempt((count) => count + 1)
  }

  const upload = async (code, file, replaceId) => {
    if (!file.size || file.size > maxUploadBytes) {
      setError(file.size ? 'file_too_large' : 'file_empty')
      return
    }
    const signal = request.current
    setBusy(true)
    setError('')
    try {
      await documentAttachments.upload(endpoint, code, file, replaceId, signal)
    } catch (err) {
      if (!signal.aborted) {
        setError(uploadErrors[err?.response?.status] ?? 'file_save_failed')
        setBusy(false)
      }
      return
    }
    try {
      const data = await documentAttachments.list(endpoint, signal)
      if (!signal.aborted) setDocuments(data)
    } catch {
      if (!signal.aborted) {
        setDocuments(null)
        setError('documents_failed')
      }
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  if (documents?.length === 0) return null
  const Heading = 'h' + headingLevel
  return <section className='document-attachments-section'>
    <Heading>{heading ?? label('documents')}</Heading>
    {error && <p role='alert'>{label(error)}</p>}
    {!documents && error && <button type='button' className='btn btn-sm btn-outline-primary' onClick={retry}>
      {label('retry')}
    </button>}
    {!documents && !error && <p role='status'>{label('documents_loading')}</p>}
    {documents && <AttachmentList {...options} documents={documents} endpoint={endpoint}
      label={label} onUpload={upload} busy={busy} />}
  </section>
}

// With just the owning record, the panel loads its configured document types and manages uploads.
// Pass documents and onUpload to embed the list in a form that coordinates its own saves.
export default function DocumentAttachments({ session, context, table, objectId,
  documents, label, ...options
}) {
  const intl = useContext(IntlContext)
  const translate = label ?? ((key) => {
    const id = 'perun.document_attachments.' + key
    return intl ? intl.formatMessage({ id, defaultMessage: id }) : id
  })
  if (!session || !context || !table || !objectId || String(objectId) === '0') return null
  const endpoint = documentAttachments.endpoint({ session, context, table, objectId })
  const printUrl = (path) => templateUrl(path, session, objectId)
  return documents === undefined
    ? <ConfiguredAttachments key={endpoint} endpoint={endpoint} label={translate} printUrl={printUrl} {...options} />
    : <AttachmentList key={endpoint} documents={documents} endpoint={endpoint} label={translate} printUrl={printUrl} {...options} />
}
