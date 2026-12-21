import React, { useContext } from 'react'
import { IntlContext } from 'react-intl'
import { documentAttachments, templateUrl } from './attachments'
import AttachmentList from './AttachmentList'
import ConfiguredAttachments from './ConfiguredAttachments'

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
