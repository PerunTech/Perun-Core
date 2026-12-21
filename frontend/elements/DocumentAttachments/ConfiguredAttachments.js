import React, { useEffect, useRef, useState } from 'react'
import { documentAttachments, maxUploadBytes, uploadErrors } from './attachments'
import AttachmentList from './AttachmentList'

export default function ConfiguredAttachments({ endpoint, heading, headingLevel = 2, label, ...options }) {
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
