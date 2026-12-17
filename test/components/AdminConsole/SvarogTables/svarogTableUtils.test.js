import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  EXPORT_PROBLEMS, OBJECT_TYPES, buildNewTableExport, buildTableExport, dropEmptyValues, exportProblems, fieldProblems,
  fieldRecordProblems, formDataToDbDataObject, tableProblems, toDbDataArray
} from '../../../../frontend/components/AdminConsole/SvarogTables/svarogTableUtils'

const DBO = 'com.prtech.svarog_common.DbDataObject'
const DBA = 'com.prtech.svarog_common.DbDataArray'

const tableRecord = (extra = {}) => ({
  recordType: 'TABLE', TABLE_NAME: 'SPOT_CHECK', SCHEMA: '{DEFAULT_SCHEMA}', REPO_NAME: '{MASTER_REPO}',
  LABEL_CODE: 'spot_check.general', SYSTEM_TABLE: false, REPO_TABLE: false, IS_CONFIG_TABLE: false, USE_CACHE: false,
  CACHE_TYPE: 'LRU_TTL', CACHE_SIZE: 5000, CACHE_EXPIRY: 30, ...extra
})
const fieldRecord = (name, extra = {}) => ({
  recordType: 'FIELD', OBJECT_ID: 0, FIELD_NAME: name, LABEL_CODE: `spot_check.${name.toLowerCase()}`, FIELD_TYPE: 'NVARCHAR',
  FIELD_SIZE: 50, SORT_ORDER: 100, IS_NULL: true, IS_UNIQUE: false, IS_PRIMARY_KEY: false, ...extra
})
const pkidRecord = () => fieldRecord('PKID', { FIELD_TYPE: 'NUMERIC', FIELD_SIZE: 18, SORT_ORDER: 10, IS_NULL: false, IS_PRIMARY_KEY: true })

const items = (exportData) => exportData[DBA].items.map(item => item[DBO])
const valuesOf = (dbo) => Object.assign({}, ...dbo.values)
const codes = (problems) => problems.map(p => p.code)

const serverObject = (objectId, parentId, objectType, values) => ({
  [DBO]: { pkid: objectId, object_id: objectId, parent_id: parentId, object_type: objectType, status: 'VALID', user_id: -13, values: Object.entries(values).map(([k, v]) => ({ [k]: v })) }
})
const serverTable = (parentId = 0) => serverObject(500, parentId, 50, {
  REPO_NAME: 'NAITS', TABLE_NAME: 'SPOT_CHECK', SCHEMA: 'NAITS', SYSTEM_TABLE: false, REPO_TABLE: false, LABEL_CODE: 'spot_check.general',
  USE_CACHE: false, CACHE_TYPE: 'LRU_TTL', CACHE_SIZE: 5000, CACHE_EXPIRY: 30, IS_CONFIG_TABLE: false
})
const serverFields = () => toDbDataArray([
  serverObject(501, 500, 51, { FIELD_NAME: 'PKID', FIELD_TYPE: 'NUMERIC', FIELD_SIZE: 18, SORT_ORDER: 10, IS_PRIMARY_KEY: true, IS_NULL: false }),
  serverObject(502, 500, 51, { FIELD_NAME: 'USER_NAME', FIELD_TYPE: 'NVARCHAR', FIELD_SIZE: 100, SORT_ORDER: 100, CODE_LIST_MNEMONIC: 'USERS' }),
  serverObject(503, 500, 51, { FIELD_NAME: 'SIGNED_AT', FIELD_TYPE: 'TIMESTAMP', FIELD_SIZE: 3, SORT_ORDER: 200 }),
])

describe('formDataToDbDataObject', () => {
  it('gives a new table and a new field the object types svarog loads', () => {
    expect(formDataToDbDataObject(tableRecord(), 1)[DBO].object_type).toBe(OBJECT_TYPES.TABLE)
    expect(formDataToDbDataObject(fieldRecord('NAME'), 1)[DBO].object_type).toBe(OBJECT_TYPES.FIELD)
    expect(OBJECT_TYPES).toEqual({ TABLE: 50, FIELD: 51 })
  })

  it('keeps an object type the record already has and leaves the record keys out of the values', () => {
    const dbo = formDataToDbDataObject({ ...fieldRecord('NAME'), OBJECT_TYPE: 51, OBJECT_ID: 7, PKID: 8, PARENT_ID: 9 }, 1)[DBO]
    expect(dbo).toMatchObject({ object_type: 51, object_id: 7, pkid: 8, parent_id: 9, user_id: 1 })
    expect(Object.keys(valuesOf(dbo))).not.toEqual(expect.arrayContaining(['recordType', 'OBJECT_ID', 'OBJECT_TYPE', 'PKID', 'PARENT_ID']))
  })
})

describe('dropEmptyValues', () => {
  it('drops undefined, null and empty values and keeps false and 0', () => {
    const data = toDbDataArray([{ [DBO]: { values: [{ A: undefined }, { B: null }, { C: '' }, {}, { D: false }, { E: 0 }, { F: 'x' }] } }])
    expect(items(dropEmptyValues(data))[0].values).toEqual([{ D: false }, { E: 0 }, { F: 'x' }])
  })
})

describe('buildNewTableExport', () => {
  it('puts the table first with PARENT_NAME, then the fields still in the editor', () => {
    const formData = [
      pkidRecord(),
      tableRecord({ PARENT_NAME: 'HOLDING' }),
      fieldRecord('USER_NAME'),
      fieldRecord('GONE', { deleted: true }),
    ]
    const objects = items(buildNewTableExport(formData, 3))
    expect(objects.map(o => o.object_type)).toEqual([50, 51, 51])
    expect(valuesOf(objects[0])).toMatchObject({ TABLE_NAME: 'SPOT_CHECK', PARENT_NAME: 'HOLDING' })
    expect(objects.slice(1).map(o => valuesOf(o).FIELD_NAME)).toEqual(['PKID', 'USER_NAME'])
  })

  it('leaves out values the form left empty', () => {
    const formData = [tableRecord({ PARENT_NAME: '' }), fieldRecord('USER_NAME', { CODE_LIST_MNEMONIC: '', GUI_METADATA: undefined })]
    const [table, field] = items(buildNewTableExport(formData, 3))
    expect(valuesOf(table)).not.toHaveProperty('PARENT_NAME')
    expect(field.values.every(entry => Object.keys(entry).length === 1)).toBe(true)
    expect(valuesOf(field)).not.toHaveProperty('CODE_LIST_MNEMONIC')
    expect(valuesOf(field)).not.toHaveProperty('GUI_METADATA')
  })

  it('makes a file with nothing svarog would refuse', () => {
    expect(exportProblems(buildNewTableExport([tableRecord(), pkidRecord(), fieldRecord('USER_NAME')], 3))).toEqual([])
  })
})

describe('buildTableExport', () => {
  it('writes the resolved parent into the table item, in the export and the server copy', () => {
    const { exportData, serverJson } = buildTableExport({ tableData: serverTable(42), fieldsData: serverFields(), parentName: 'HOLDING' })
    expect(valuesOf(items(exportData)[0]).PARENT_NAME).toBe('HOLDING')
    expect(valuesOf(items(serverJson)[0]).PARENT_NAME).toBe('HOLDING')
    expect(items(exportData).map(o => o.object_id)).toEqual([500, 501, 502, 503])
    expect(exportProblems(exportData)).toEqual([])
  })

  it('has no PARENT_NAME for a table without a parent', () => {
    const { exportData } = buildTableExport({ tableData: serverTable(), fieldsData: serverFields() })
    expect(valuesOf(items(exportData)[0])).not.toHaveProperty('PARENT_NAME')
  })

  it('applies the edits: a changed parent, a cleared code list, a deleted field and a new one', () => {
    const formData = [
      { recordType: 'TABLE', OBJECT_ID: 500, OBJECT_TYPE: 50, TABLE_NAME: 'SPOT_CHECK', PARENT_NAME: 'ANIMAL' },
      { recordType: 'FIELD', OBJECT_ID: 502, FIELD_NAME: 'USER_NAME', CODE_LIST_MNEMONIC: '' },
      { recordType: 'FIELD', OBJECT_ID: 503, deleted: true },
      fieldRecord('LATITUDE', { FIELD_TYPE: 'NUMERIC', FIELD_SIZE: 0, SORT_ORDER: 300 }),
    ]
    const { exportData, serverJson } = buildTableExport({ tableData: serverTable(42), fieldsData: serverFields(), parentName: 'HOLDING', formData, userId: 3 })
    const objects = items(exportData)
    expect(valuesOf(objects[0]).PARENT_NAME).toBe('ANIMAL')
    expect(objects.map(o => valuesOf(o).FIELD_NAME ?? valuesOf(o).TABLE_NAME)).toEqual(['SPOT_CHECK', 'PKID', 'USER_NAME', 'LATITUDE'])
    expect(valuesOf(objects[2])).not.toHaveProperty('CODE_LIST_MNEMONIC')
    expect(objects[3]).toMatchObject({ object_type: 51, object_id: 0, user_id: 3 })
    expect(items(serverJson)).toHaveLength(4)
    expect(valuesOf(items(serverJson)[2]).CODE_LIST_MNEMONIC).toBe('USERS')
  })

  it('drops the parent when the edit clears it', () => {
    const formData = [{ recordType: 'TABLE', OBJECT_ID: 500, PARENT_NAME: '' }]
    const { exportData } = buildTableExport({ tableData: serverTable(42), fieldsData: serverFields(), parentName: 'HOLDING', formData })
    expect(valuesOf(items(exportData)[0])).not.toHaveProperty('PARENT_NAME')
  })

  it('leaves the server answers as they were', () => {
    const tableData = serverTable(42)
    const fieldsData = serverFields()
    const before = JSON.stringify([tableData, fieldsData])
    buildTableExport({ tableData, fieldsData, parentName: 'HOLDING', formData: [{ recordType: 'FIELD', OBJECT_ID: 503, deleted: true }] })
    expect(JSON.stringify([tableData, fieldsData])).toBe(before)
  })
})

describe('tableProblems', () => {
  it('asks for the cache size and expiry unless the cache is PERM', () => {
    expect(codes(tableProblems({ TABLE_NAME: 'T', CACHE_TYPE: 'LRU_TTL' }))).toEqual(['cache_size', 'cache_expiry'])
    expect(codes(tableProblems({ TABLE_NAME: 'T' }))).toEqual(['cache_size', 'cache_expiry'])
    expect(tableProblems({ TABLE_NAME: 'T', CACHE_TYPE: 'PERM' })).toEqual([])
    expect(tableProblems({ TABLE_NAME: 'T', CACHE_TYPE: 'LRU', CACHE_SIZE: '100', CACHE_EXPIRY: 0 })).toEqual([])
  })

  it('needs a table name', () => {
    expect(codes(tableProblems({ CACHE_TYPE: 'PERM' }))).toEqual(['table_name'])
  })
})

describe('fieldProblems', () => {
  it('needs a name, a type svarog knows, a size and a sort order', () => {
    expect(fieldProblems({ FIELD_NAME: 'A', FIELD_TYPE: 'BLOB', FIELD_SIZE: 0, SORT_ORDER: '10' })).toEqual([])
    expect(codes(fieldProblems({ FIELD_TYPE: 'nvarchar', FIELD_SIZE: null, SORT_ORDER: '' }))).toEqual(['field_name', 'field_type', 'field_size', 'sort_order'])
    expect(codes(fieldProblems({ FIELD_NAME: 'A', FIELD_TYPE: 'VARCHAR', FIELD_SIZE: 'x', SORT_ORDER: 1.5 }))).toEqual(['field_type', 'field_size', 'sort_order'])
  })

  it('names the field and lists the types', () => {
    expect(fieldProblems({ FIELD_NAME: 'A', FIELD_SIZE: 1, SORT_ORDER: 1 })[0].values).toEqual({
      field: 'A', types: 'NVARCHAR, BOOLEAN, NUMERIC, TIMESTAMP, DATE, TIME, BLOB, TEXT, GEOMETRY'
    })
  })
})

describe('exportProblems', () => {
  const exportOf = (...records) => toDbDataArray(records.map(record => formDataToDbDataObject(record, 1)))

  it('needs exactly one table and at least one field', () => {
    expect(codes(exportProblems(exportOf(pkidRecord())))).toEqual(['no_table'])
    expect(codes(exportProblems(exportOf(tableRecord(), tableRecord(), pkidRecord())))).toEqual(['several_tables'])
    expect(codes(exportProblems(exportOf(tableRecord())))).toEqual(['no_fields'])
    expect(codes(exportProblems({}))).toEqual(['no_table', 'no_fields'])
  })

  it('needs a PKID field that is NUMERIC 18 and the primary key', () => {
    expect(codes(exportProblems(exportOf(tableRecord(), fieldRecord('NAME'))))).toEqual(['no_pkid'])
    expect(codes(exportProblems(exportOf(tableRecord(), { ...pkidRecord(), IS_PRIMARY_KEY: false })))).toEqual(['pkid_shape'])
    expect(codes(exportProblems(exportOf(tableRecord(), { ...pkidRecord(), FIELD_SIZE: 10 })))).toEqual(['pkid_shape'])
  })

  it('reports each field by name, or by position when it has none', () => {
    const problems = exportProblems(exportOf(tableRecord({ CACHE_SIZE: undefined }), pkidRecord(), fieldRecord('NAME', { SORT_ORDER: undefined }), fieldRecord('', { FIELD_SIZE: undefined })))
    expect(problems).toEqual([
      { code: 'cache_size' },
      { code: 'sort_order', values: { field: 'NAME' } },
      { code: 'field_name', values: { field: '#3' } },
      { code: 'field_size', values: { field: '#3' } },
    ])
  })

  it('reports a field name used more than once, whatever its case, once', () => {
    const problems = exportProblems(exportOf(tableRecord(), pkidRecord(), fieldRecord('NAME'), fieldRecord('name'), fieldRecord('Name')))
    expect(problems).toEqual([{ code: 'field_duplicate', values: { field: 'name' } }])
  })

  it('ignores items that are neither a table nor a field', () => {
    expect(exportProblems(exportOf(tableRecord(), pkidRecord(), { recordType: 'OTHER', OBJECT_TYPE: 7 }))).toEqual([])
  })
})

describe('fieldRecordProblems', () => {
  const fields = [{ OBJECT_ID: 501, FIELD_NAME: 'PKID' }, { OBJECT_ID: 502, FIELD_NAME: 'USER_NAME' }, { FIELD_NAME: 'ADDED' }]

  it('refuses a new field with the name of one the table has', () => {
    expect(codes(fieldRecordProblems(fieldRecord('user_name'), fields))).toEqual(['field_duplicate'])
    expect(codes(fieldRecordProblems(fieldRecord('ADDED'), fields))).toEqual(['field_duplicate'])
    expect(fieldRecordProblems(fieldRecord('OTHER'), fields)).toEqual([])
  })

  it('lets a field keep its own name', () => {
    expect(fieldRecordProblems(fieldRecord('USER_NAME', { OBJECT_ID: 502 }), fields)).toEqual([])
    expect(codes(fieldRecordProblems(fieldRecord('USER_NAME', { OBJECT_ID: 501 }), fields))).toEqual(['field_duplicate'])
  })

  it('applies the field rules too', () => {
    expect(codes(fieldRecordProblems(fieldRecord('OTHER', { SORT_ORDER: undefined }), fields))).toEqual(['sort_order'])
  })
})

describe('export problem labels', () => {
  it('match the en_US labels, which carry the same text', () => {
    const labels = Object.fromEntries(readFileSync(new URL('../../../../labels/en_USLabels.properties', import.meta.url), 'utf8')
      .split('\n').map(line => line.match(/^([^#=]+)=(.*)$/)).filter(Boolean).map(([, key, value]) => [key, value]))
    for (const [code, text] of Object.entries(EXPORT_PROBLEMS)) {
      expect(labels[`perun.admin_console.table_export_${code}`], code).toBe(text)
    }
  })
})
