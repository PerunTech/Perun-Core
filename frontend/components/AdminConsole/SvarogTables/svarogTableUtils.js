export const META_KEYS = ['OBJECT_ID', 'OBJECT_TYPE', 'PKID', 'PARENT_ID', 'recordType']

const DB_DATA_OBJECT = 'com.prtech.svarog_common.DbDataObject'
const DB_DATA_ARRAY = 'com.prtech.svarog_common.DbDataArray'

// svarog's OBJECT_TYPE_TABLE and OBJECT_TYPE_FIELD: a table file's other items are ignored
export const OBJECT_TYPES = { TABLE: 50, FIELD: 51 }
export const FIELD_TYPES = ['NVARCHAR', 'BOOLEAN', 'NUMERIC', 'TIMESTAMP', 'DATE', 'TIME', 'BLOB', 'TEXT', 'GEOMETRY']

export const EXPORT_PROBLEMS = {
  no_table: 'There is no table definition: fill in the table form and confirm it.',
  several_tables: 'The export holds more than one table definition.',
  table_name: 'The table has no TABLE_NAME.',
  cache_size: 'CACHE_SIZE is required unless CACHE_TYPE is PERM.',
  cache_expiry: 'CACHE_EXPIRY is required unless CACHE_TYPE is PERM.',
  no_fields: 'The table has no fields.',
  no_pkid: 'The table has no PKID field (NUMERIC, size 18, primary key).',
  pkid_shape: 'PKID must be NUMERIC with size 18 and be the primary key.',
  field_name: 'Field {field} has no FIELD_NAME.',
  field_duplicate: 'Field {field} is defined more than once.',
  field_type: 'Field {field}: FIELD_TYPE must be one of {types}.',
  field_size: 'Field {field} has no FIELD_SIZE.',
  sort_order: 'Field {field} has no SORT_ORDER.',
}

export const FLAG_META = [
  { key: 'SYSTEM_TABLE', label: 'SYSTEM', color: '#7c3aed' },
  { key: 'REPO_TABLE', label: 'REPO', color: '#0891b2' },
  { key: 'IS_CONFIG_TABLE', label: 'CONFIG', color: '#d97706' },
]

export const FIELD_UISCHEMA_OVERRIDE = {
  'ui:order': ['FIELD_NAME', 'LABEL_CODE', 'FIELD_TYPE', 'FIELD_SIZE', 'SORT_ORDER', 'CODE_LIST_MNEMONIC', 'IS_NULL', 'IS_UNIQUE', 'IS_PRIMARY_KEY', 'INDEX_NAME', '*'],
  // The services title IS_NULL "Mandatory", so its box is ticked when the value is false. rjsf labels a
  // boolean with a ui:widget above it as well, and the widget already labels the box.
  IS_NULL: { 'ui:widget': 'InvertedMandatoryCheckbox', 'ui:label': false },
}

// PARENT_NAME is not a SVAROG_TABLES column: SvarogTableFormWrapper adds it to the schema before the form renders
export const TABLE_UISCHEMA_OVERRIDE = {
  'ui:order': ['TABLE_NAME', 'SCHEMA', 'REPO_NAME', 'LABEL_CODE', 'PARENT_NAME', 'SYSTEM_TABLE', 'REPO_TABLE', 'IS_CONFIG_TABLE', 'USE_CACHE', 'CACHE_TYPE', 'CACHE_SIZE', 'CACHE_EXPIRY', '*'],
  TABLE_NAME: { 'ui:classNames': 'stp-edit-field' },
  SCHEMA: { 'ui:classNames': 'stp-edit-field' },
  REPO_NAME: { 'ui:classNames': 'stp-edit-field' },
  LABEL_CODE: { 'ui:classNames': 'stp-edit-field' },
  PARENT_NAME: { 'ui:classNames': 'stp-edit-field' },
  SYSTEM_TABLE: { 'ui:classNames': 'stp-edit-toggle stp-section-start', 'ui:widget': 'CustomCheckboxWidget', 'ui:label': false, 'ui:options': { color: '#7c3aed' } },
  REPO_TABLE: { 'ui:classNames': 'stp-edit-toggle', 'ui:widget': 'CustomCheckboxWidget', 'ui:label': false, 'ui:options': { color: '#0891b2' } },
  IS_CONFIG_TABLE: { 'ui:classNames': 'stp-edit-toggle', 'ui:widget': 'CustomCheckboxWidget', 'ui:label': false, 'ui:options': { color: '#d97706' } },
  USE_CACHE: { 'ui:classNames': 'stp-edit-toggle stp-section-start stp-use-cache-toggle', 'ui:widget': 'CustomCheckboxWidget', 'ui:label': false, 'ui:options': { color: '#059669' } },
  CACHE_TYPE: { 'ui:classNames': 'stp-edit-field' },
  CACHE_SIZE: { 'ui:classNames': 'stp-edit-field' },
  CACHE_EXPIRY: { 'ui:classNames': 'stp-edit-field' },
  CONFIG_UNQ_ID: { 'ui:classNames': 'stp-edit-field stp-section-start' },
  CONFIG_TYPE_ID: { 'ui:classNames': 'stp-edit-field' },
  CONFIG_RELATION_TYPE: { 'ui:classNames': 'stp-edit-field' },
  CONFIG_RELATION_ID: { 'ui:classNames': 'stp-edit-field' },
  EXTENDED_PARAMS: { 'ui:widget': 'hidden' }
}

export const isTrue = (v) => v === true || v === 'true' || v === 1

export const normalizeRow = (prefix, row) => {
  const out = {}
  for (const [k, v] of Object.entries(row)) {
    out[k.startsWith(prefix) ? k.slice(prefix.length) : k] = v
  }
  return out
}

export const normalizeField = (row) => normalizeRow('SVAROG_FIELDS.', row)

export const parseDbDataArray = (response) => {
  const items = response?.[DB_DATA_ARRAY]?.items
  if (!Array.isArray(items)) return []
  return items.map(item => {
    const dbo = item[DB_DATA_OBJECT]
    if (!dbo) return null
    return {
      OBJECT_ID: dbo.object_id,
      PKID: dbo.pkid,
      PARENT_ID: dbo.parent_id,
      OBJECT_TYPE: dbo.object_type,
      ...Object.assign({}, ...(dbo.values || [])),
    }
  }).filter(Boolean)
}

export const formDataToValues = (formData) =>
  Object.entries(formData)
    .filter(([key]) => !META_KEYS.includes(key))
    .map(([key, value]) => ({ [key]: value }))

export const formDataToDbDataObject = (formData, userId) => ({
  [DB_DATA_OBJECT]: {
    pkid: formData.PKID || 0,
    object_id: formData.OBJECT_ID || 0,
    dt_insert: new Date().toISOString(),
    dt_delete: '9999-12-31T02:00:00.000Z',
    parent_id: formData.PARENT_ID || 0,
    object_type: formData.OBJECT_TYPE || OBJECT_TYPES[formData.recordType] || 0,
    status: 'VALID',
    user_id: userId,
    values: formDataToValues(formData)
  }
})

export const applyFormDataOverrides = (items, overrides) => {
  for (const item of items) {
    const dbDataObject = item[DB_DATA_OBJECT]
    if (!dbDataObject) continue
    const override = overrides.find(o => o.OBJECT_ID === dbDataObject.object_id)
    if (override) {
      const overrideMap = Object.fromEntries(formDataToValues(override).map(e => Object.entries(e)[0]))
      dbDataObject.values = dbDataObject.values.map(entry => {
        const key = Object.keys(entry)[0]
        return key in overrideMap ? { [key]: overrideMap[key] } : entry
      })
      const existingKeys = new Set(dbDataObject.values.map(e => Object.keys(e)[0]))
      for (const [key, val] of Object.entries(overrideMap)) {
        if (!existingKeys.has(key)) dbDataObject.values.push({ [key]: val })
      }
    }
  }
}

export const toDbDataArray = (items) => ({ [DB_DATA_ARRAY]: { indexField: null, filter: null, items, idxItems: [] } })

export const objectValue = (dbDataObject, key) => dbDataObject?.values?.find(entry => key in entry)?.[key]

const isEmpty = (v) => v === undefined || v === null || v === ''

// svarog reads an empty CODE_LIST_MNEMONIC or PARENT_NAME as a name to look up
export const dropEmptyValues = (exportData) => {
  for (const item of exportData?.[DB_DATA_ARRAY]?.items || []) {
    const dbDataObject = item?.[DB_DATA_OBJECT]
    if (Array.isArray(dbDataObject?.values)) {
      dbDataObject.values = dbDataObject.values.filter(entry => Object.values(entry).some(v => !isEmpty(v)))
    }
  }
  return exportData
}

const asArray = (data) => (Array.isArray(data) ? data : data ? [data] : [])
const clone = (value) => JSON.parse(JSON.stringify(value))

export const buildNewTableExport = (formData, userId) => {
  const table = formData.find(item => item.recordType === 'TABLE')
  const fields = formData.filter(item => item.recordType === 'FIELD' && !item.deleted)
  const items = [table, ...fields].filter(Boolean).map(record => formDataToDbDataObject(record, userId))
  return dropEmptyValues(toDbDataArray(items))
}

// tableData and fieldsData are WsCore/object and WsCore/children answers; serverJson is the export before formData
export const buildTableExport = ({ tableData, fieldsData, parentName, formData = [], userId }) => {
  const tableItems = clone(asArray(tableData))
  if (parentName) applyFormDataOverrides(tableItems, tableItems.map(item => ({ OBJECT_ID: item[DB_DATA_OBJECT]?.object_id, PARENT_NAME: parentName })))
  const fieldItems = clone(fieldsData?.[DB_DATA_ARRAY]?.items || [])
  const serverJson = dropEmptyValues(toDbDataArray(clone([...tableItems, ...fieldItems])))

  const fieldRecords = formData.filter(item => item.recordType === 'FIELD')
  const deletedIds = new Set(fieldRecords.filter(item => item.deleted).map(item => item.OBJECT_ID))
  const fields = fieldItems.filter(item => !deletedIds.has(item[DB_DATA_OBJECT]?.object_id))
  applyFormDataOverrides(fields, fieldRecords)
  const newFields = fieldRecords.filter(item => !item.OBJECT_ID && !item.deleted).map(record => formDataToDbDataObject(record, userId))
  applyFormDataOverrides(tableItems, formData.filter(item => item.recordType === 'TABLE'))

  return { exportData: dropEmptyValues(toDbDataArray([...tableItems, ...fields, ...newFields])), serverJson }
}

const isInteger = (v) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isInteger(Number(v))
const upperName = (values) => String(values.FIELD_NAME ?? '').trim().toUpperCase()

export const tableProblems = (values) => {
  const problems = []
  if (isEmpty(values.TABLE_NAME)) problems.push({ code: 'table_name' })
  if (values.CACHE_TYPE !== 'PERM') {
    if (!isInteger(values.CACHE_SIZE)) problems.push({ code: 'cache_size' })
    if (!isInteger(values.CACHE_EXPIRY)) problems.push({ code: 'cache_expiry' })
  }
  return problems
}

export const fieldProblems = (values, field = values.FIELD_NAME || '?') => {
  const problems = []
  if (isEmpty(values.FIELD_NAME)) problems.push({ code: 'field_name', values: { field } })
  if (!FIELD_TYPES.includes(values.FIELD_TYPE)) problems.push({ code: 'field_type', values: { field, types: FIELD_TYPES.join(', ') } })
  if (!isInteger(values.FIELD_SIZE)) problems.push({ code: 'field_size', values: { field } })
  if (!isInteger(values.SORT_ORDER)) problems.push({ code: 'sort_order', values: { field } })
  return problems
}

// A field about to be confirmed, against the table's fields as the editor lists them
export const fieldRecordProblems = (record, fields) => {
  const problems = fieldProblems(record)
  const name = upperName(record)
  const sameName = fields.some(f => upperName(f) === name && !(record.OBJECT_ID && f.OBJECT_ID === record.OBJECT_ID))
  if (name && sameName) problems.push({ code: 'field_duplicate', values: { field: record.FIELD_NAME } })
  return problems
}

// What would make svarog skip the file (DbInit.dbDataArray2DbDataTable) or the upgrade fail on it
export const exportProblems = (exportData) => {
  const objects = (exportData?.[DB_DATA_ARRAY]?.items || []).map(item => item?.[DB_DATA_OBJECT]).filter(Boolean)
  const valuesOf = (dbDataObject) => Object.assign({}, ...(dbDataObject.values || []))
  const tables = objects.filter(o => Number(o.object_type) === OBJECT_TYPES.TABLE).map(valuesOf)
  const fields = objects.filter(o => Number(o.object_type) === OBJECT_TYPES.FIELD).map(valuesOf)

  const problems = []
  if (tables.length === 0) problems.push({ code: 'no_table' })
  if (tables.length > 1) problems.push({ code: 'several_tables' })
  if (tables.length === 1) problems.push(...tableProblems(tables[0]))
  if (fields.length === 0) {
    problems.push({ code: 'no_fields' })
    return problems
  }

  const pkid = fields.find(values => upperName(values) === 'PKID')
  if (!pkid) problems.push({ code: 'no_pkid' })
  else if (pkid.FIELD_TYPE !== 'NUMERIC' || Number(pkid.FIELD_SIZE) !== 18 || !isTrue(pkid.IS_PRIMARY_KEY)) problems.push({ code: 'pkid_shape' })

  const seen = new Set()
  const duplicates = new Set()
  fields.forEach((values, i) => {
    problems.push(...fieldProblems(values, values.FIELD_NAME || `#${i + 1}`))
    const name = upperName(values)
    if (name && seen.has(name) && !duplicates.has(name)) {
      duplicates.add(name)
      problems.push({ code: 'field_duplicate', values: { field: values.FIELD_NAME } })
    }
    seen.add(name)
  })
  return problems
}

export const fetchInBatches = async (items, batchSize, fetchFn) => {
  const results = []
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize)
    results.push(...await Promise.all(batch.map(fetchFn)))
  }
  return results
}

export const downloadJson = (data, fileName) => {
  if (!data) return
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName}.json`
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
