import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { getParentTableName, getTableNames } from '../../../../frontend/components/AdminConsole/SvarogTables/svarogTablesApi'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

beforeEach(() => { vi.stubGlobal('window', { server: 'http://backend' }) })

describe('svarogTablesApi', () => {
  it('lists every table name once, sorted', async () => {
    axios.get.mockResolvedValue({ data: [{ 'SVAROG_TABLES.TABLE_NAME': 'HOLDING' }, { 'SVAROG_TABLES.TABLE_NAME': 'ANIMAL' }, { 'SVAROG_TABLES.TABLE_NAME': 'HOLDING' }, {}] })
    expect(await getTableNames('sid')).toEqual(['ANIMAL', 'HOLDING'])
    expect(axios.get).toHaveBeenCalledWith('http://backend/ReactElements/getTableData/sid/SVAROG_TABLES/0')
  })

  it('reads an answer that is not a list as no tables', async () => {
    axios.get.mockResolvedValue({ data: '' })
    expect(await getTableNames('sid')).toEqual([])
  })

  it('reads the parent table name from its SVAROG_TABLES object', async () => {
    axios.get.mockResolvedValue({ data: { 'com.prtech.svarog_common.DbDataObject': { object_id: 42, values: [{ REPO_NAME: 'NAITS' }, { TABLE_NAME: 'HOLDING' }] } } })
    expect(await getParentTableName('sid', 42)).toBe('HOLDING')
    expect(axios.get).toHaveBeenCalledWith('http://backend/WsCore/object/sid/42/SVAROG_TABLES')
  })

  it('asks nothing for a table without a parent', async () => {
    expect(await getParentTableName('sid', 0)).toBeUndefined()
    expect(await getParentTableName('sid', undefined)).toBeUndefined()
    expect(axios.get).not.toHaveBeenCalled()
  })

  it('lets a failed request reject', async () => {
    axios.get.mockRejectedValue(new Error('500'))
    await expect(getParentTableName('sid', 42)).rejects.toThrow('500')
  })
})
