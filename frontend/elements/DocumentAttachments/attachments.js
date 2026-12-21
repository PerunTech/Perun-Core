import axios from 'axios'

export const previewMimeTypes = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }

// WsDocumentAttachments' MAX_UPLOAD_BYTES
export const maxUploadBytes = 25 * 1024 * 1024
export const uploadErrors = { 403: 'upload_forbidden', 404: 'upload_missing', 409: 'upload_conflict', 413: 'file_too_large' }

const flexRow = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '.25rem .55rem' }
export const layout = {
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

export const fileSuffix = (name) => /\.([^.]+)$/.exec(String(name ?? ''))?.[1].toLowerCase()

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

export function templateUrl(path, session, objectId) {
  if (typeof path !== 'string' || !/^\/[a-z]/i.test(path) || /[\\\p{Cc}]/u.test(path)) return undefined

  // Configuration stores a path relative to the Perun services root.
  const base = new URL(window.server.replace(/\/+$/, '') + '/', window.location.href)
  const resolved = new URL(path.slice(1)
    .replace(/%TOKEN%/g, encodeURIComponent(session))
    .replace(/%OBJECT_ID%/g, encodeURIComponent(objectId)), base)
  if (resolved.origin === base.origin && resolved.pathname.startsWith(base.pathname)) return resolved.href
  return undefined
}
