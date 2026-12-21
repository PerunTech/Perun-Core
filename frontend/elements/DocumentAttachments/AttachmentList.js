import React, { useRef, useState } from 'react'
import { documentAttachments, fileSuffix, layout, previewMimeTypes } from './attachments'
import AttachmentPreview from './AttachmentPreview'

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

export default function AttachmentList({ documents, endpoint, documentOptions, onUpload, busy, label, readOnly, printUrl }) {
  return <ul className='document-attachments' style={layout.list}>
    {documents.map((doc) => <Attachment key={doc.code} doc={doc} endpoint={endpoint}
      options={documentOptions?.(doc)} onUpload={onUpload} busy={busy} label={label} readOnly={readOnly}
      printUrl={printUrl(doc.printTemplatePath)} />)}
  </ul>
}
