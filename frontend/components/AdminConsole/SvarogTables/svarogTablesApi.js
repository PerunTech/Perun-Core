import axios from 'axios'
import { objectValue } from './svarogTableUtils'

export const getTableNames = async (svSession) => {
  const res = await axios.get(`${window.server}/ReactElements/getTableData/${svSession}/SVAROG_TABLES/0`)
  const rows = Array.isArray(res?.data) ? res.data : []
  return [...new Set(rows.map(row => row['SVAROG_TABLES.TABLE_NAME']).filter(Boolean))].sort()
}

// A SVAROG_TABLES row's parent_id is its parent table's object_id, 0 without one
export const getParentTableName = async (svSession, parentId) => {
  if (!(Number(parentId) > 0)) return undefined
  const res = await axios.get(`${window.server}/WsCore/object/${svSession}/${parentId}/SVAROG_TABLES`)
  return objectValue(res?.data?.['com.prtech.svarog_common.DbDataObject'], 'TABLE_NAME')
}
