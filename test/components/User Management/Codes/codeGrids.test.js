// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { readAclData } from '../../../../frontend/components/User Management/People/aclCatalog'
import { PERMISSION_CODES, catalogColumns, catalogRows } from '../../../../frontend/components/User Management/Codes/codeGrids'

const aclRow = (id, tableId, code, access = 'READ', unq) => ({
  'SVAROG_ACL.OBJECT_ID': id,
  'SVAROG_ACL.ACL_OBJECT_ID': tableId,
  'SVAROG_ACL.ACL_OBJECT_TYPE': 50,
  'SVAROG_ACL.LABEL_CODE': code,
  'SVAROG_ACL.ACCESS_TYPE': access,
  ...(unq ? { 'SVAROG_ACL.ACL_CONFIG_UNQ': unq } : {}),
})
const sidRow = (sid, acl) => ({ 'SVAROG_SID_ACL.SID_OBJECT_ID': sid, 'SVAROG_SID_ACL.ACL_OBJECT_ID': acl })

const data = readAclData({
  aclRows: [
    aclRow(1, 10, 'ANIMAL.READ'),
    aclRow(3, 10, 'Clinic', 'FULL', 'holding.type.clinic'),
    aclRow(4, 11, 'Clinic', 'FULL', 'clinic_checks'),
    aclRow(5, 0, 'card.lims_access', 'READ', 'card.lims_access'),
  ],
  holderRows: [sidRow(100, 5), sidRow(101, 5), sidRow(900, 5), sidRow(100, 3)],
  groups: [{ objectId: 100, groupName: 'VETS' }, { objectId: 101, groupName: 'LAB' }],
  tableRows: [{ 'SVAROG_TABLES.OBJECT_ID': 10, 'SVAROG_TABLES.TABLE_NAME': 'HOLDING' }],
})
const t = (id, values) => (values ? `${id} ${JSON.stringify(values)}` : id)
const field = (row, name) => row[`${PERMISSION_CODES}.${name}`]

describe('catalogColumns', () => {
  it('keeps the grid to code, kind, level and holders, so it fits beside the inspector', () => {
    expect(catalogColumns(t).map(col => col.key)).toEqual(['CODE', 'KIND', 'LEVEL', 'HELD_BY'].map(name => `${PERMISSION_CODES}.${name}`))
  })
})

describe('catalogRows', () => {
  const rows = catalogRows(data, { kinds: new Set(['scoped', 'custom']), onlyHeld: false, t })
  const byId = (id) => rows.find(row => field(row, 'PKID') === id)

  it('counts groups and direct holders, and keeps their names for the filter and the export', () => {
    expect(field(byId(5), 'GROUP_COUNT')).toBe(2)
    expect(field(byId(5), 'DIRECT_COUNT')).toBe(1)
    expect(field(byId(5), 'HELD_BY')).toBe('LAB, VETS, perun.codes.direct_holders {"count":1}')
  })

  it('marks a name that more than one permission carries', () => {
    expect(field(byId(3), 'SHARED')).toBe(2)
    expect(field(byId(5), 'SHARED')).toBe(0)
  })

  it('leaves out unheld codes when asked', () => {
    const held = catalogRows(data, { kinds: new Set(['scoped', 'custom']), onlyHeld: true, t })
    expect(held.map(row => field(row, 'PKID'))).toEqual([3, 5])
  })
})
