import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { layout, previewMimeTypes } from './attachments'

export default function AttachmentPreview({ name, mime, url, label }) {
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
