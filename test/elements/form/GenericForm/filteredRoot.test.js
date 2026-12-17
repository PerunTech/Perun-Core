// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanUpEach, data, find, mountForm, options, pick, requested, select, serveCodelists, settle, until } from './harness.js'

const SAMPLE_TYPES = ['S1', 'S2', 'S3']
const LABS_FOR = { S1: ['L1', 'L2'], S2: ['L2'], S3: ['L3'] }

const labRequest = {
  type: 'object',
  properties: {
    SAMPLE_TYPE: { type: 'string', title: 'Sample type', enum: SAMPLE_TYPES },
    LAB_OBJ_ID: { type: 'string', title: 'Laboratory' },
    DEPARTMENT: { type: 'string', title: 'Department' },
    TEST_TYPE: { type: 'string', title: 'Test type' },
    NOTE: { type: 'string', title: 'Note' }
  }
}
const labChain = {
  LAB_OBJ_ID: { 'ui:widget': 'DependencyDropdown', codelistName: 'LABS', order: 0, filterByField: 'SAMPLE_TYPE', filterEndpoint: '/labsFor/{SAMPLE_TYPE}' },
  DEPARTMENT: { 'ui:widget': 'hidden', dependentOnField: 'LAB_OBJ_ID', codelistName: 'LAB_DEPT', order: 1 },
  TEST_TYPE: { 'ui:widget': 'hidden', dependentOnField: 'DEPARTMENT', codelistName: 'TEST_TYPE', order: 2 }
}
const method = { type: 'object', properties: { 'cp.lab': labRequest } }
const uiSchema = { 'cp.lab': labChain }

const LAB = 'root_cp.lab_LAB_OBJ_ID'
const DEPT = 'root_cp.lab_DEPARTMENT'
const TEST = 'root_cp.lab_TEST_TYPE'
const SAMPLE = 'root_cp.lab_SAMPLE_TYPE'

// rjsf's enum select takes the option's index as its value
const pickSample = (id, sampleType) => pick(id, sampleType ? String(SAMPLE_TYPES.indexOf(sampleType)) : '')

const answer = (labs) => ({ data: { enums: labs, enumNames: labs.map((lab) => `Lab ${lab}`) } })

describe('GenericForm DependencyDropdown root filtered by another field', { timeout: 15000 }, () => {
  cleanUpEach()
  let get
  // Answers held back by sample type, to be let go by the test
  let held

  beforeEach(() => {
    held = {}
    get = serveCodelists({
      roots: { LABS: ['L1', 'L2', 'L3'] },
      levels: { LAB_DEPT: ['D1'], TEST_TYPE: ['T1'] },
      other: (url) => {
        const sampleType = url.match(/\/labsFor\/([^/]+)$/)?.[1]
        if (!sampleType) return undefined
        if (held[sampleType]) return held[sampleType].promise
        return answer(LABS_FOR[sampleType] ?? [])
      }
    })
  })

  const hold = (sampleType) => {
    let release
    const promise = new Promise((resolve) => { release = () => resolve(answer(LABS_FOR[sampleType])) })
    held[sampleType] = { promise, release }
  }

  const filterCalls = () => requested(get).filter((url) => url.includes('/labsFor/'))
  const rootCalls = () => requested(get).filter((url) => url.includes('PARENT_CODE_VALUE/LABS/'))
  const lab = (formId) => data(formId)['cp.lab'] || {}

  async function load (id, record = {}) {
    mountForm({ id, method, uiSchemaConfigMethod: uiSchema, tableFormDataMethod: record })
    await until(() => expect(select(LAB)).not.toBeNull())
  }

  async function walk (formId, labCode) {
    pick(LAB, labCode)
    await until(() => expect(select(DEPT)).not.toBeNull())
    pick(DEPT, 'D1')
    await until(() => expect(select(TEST)).not.toBeNull())
    pick(TEST, 'T1')
    await until(() => expect(lab(formId).TEST_TYPE).toBe('T1'))
  }

  it('draws the full list until the field has a value, then only what filterEndpoint returns', async () => {
    await load('FILTER_FIRST_FORM')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2', 'L3']))
    expect(filterCalls()).toEqual([])

    pickSample(SAMPLE, 'S1')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2']))
    expect(filterCalls()).toEqual(['http://backend/labsFor/S1'])
    expect(Array.from(select(LAB).options).map((option) => option.text).filter(Boolean)).toEqual(['Lab L1', 'Lab L2'])
    expect(rootCalls()).toHaveLength(1)
  })

  it('clears the root and every level below it when the new list lacks the picked value', async () => {
    await load('FILTER_CLEAR_FORM')
    pickSample(SAMPLE, 'S1')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2']))
    await walk('FILTER_CLEAR_FORM', 'L1')

    pickSample(SAMPLE, 'S2')
    await until(() => expect(options(LAB)).toEqual(['L2']))
    expect(select(LAB).value).toBe('')
    expect(select(DEPT)).toBeNull()
    expect(select(TEST)).toBeNull()
    const after = lab('FILTER_CLEAR_FORM')
    expect([after.LAB_OBJ_ID, after.DEPARTMENT, after.TEST_TYPE]).toEqual([undefined, undefined, undefined])
    expect(after.SAMPLE_TYPE).toBe('S2')
  })

  it('keeps the root and its chain when the new list still has the picked value', async () => {
    await load('FILTER_KEEP_FORM')
    pickSample(SAMPLE, 'S1')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2']))
    await walk('FILTER_KEEP_FORM', 'L2')

    pickSample(SAMPLE, 'S2')
    await until(() => expect(options(LAB)).toEqual(['L2']))
    await settle()
    expect(select(LAB).value).toBe('L2')
    expect(select(DEPT)?.value).toBe('D1')
    expect(select(TEST)?.value).toBe('T1')
    const after = lab('FILTER_KEEP_FORM')
    expect([after.SAMPLE_TYPE, after.LAB_OBJ_ID, after.DEPARTMENT, after.TEST_TYPE]).toEqual(['S2', 'L2', 'D1', 'T1'])
  })

  it('goes back to the full list when the field is emptied, keeping the picked value', async () => {
    await load('FILTER_EMPTIED_FORM')
    pickSample(SAMPLE, 'S1')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2']))
    pick(LAB, 'L1')
    await until(() => expect(lab('FILTER_EMPTIED_FORM').LAB_OBJ_ID).toBe('L1'))

    pickSample(SAMPLE, '')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2', 'L3']))
    expect(select(LAB).value).toBe('L1')
    expect(lab('FILTER_EMPTIED_FORM').LAB_OBJ_ID).toBe('L1')
  })

  it('draws a saved record from filterEndpoint, with its chain', async () => {
    await load('FILTER_SAVED_FORM', { 'cp.lab': { SAMPLE_TYPE: 'S2', LAB_OBJ_ID: 'L2', DEPARTMENT: 'D1', TEST_TYPE: 'T1' } })
    await until(() => expect(select(TEST)?.value).toBe('T1'))
    expect(options(LAB)).toEqual(['L2'])
    expect(select(LAB).value).toBe('L2')
    expect(select(DEPT).value).toBe('D1')
    expect(rootCalls()).toEqual([])
    expect(filterCalls()).toEqual(['http://backend/labsFor/S2'])
  })

  it('draws only the list for the latest value when answers come back out of order', async () => {
    await load('FILTER_ORDER_FORM')
    hold('S1')
    pickSample(SAMPLE, 'S1')
    await until(() => expect(filterCalls()).toHaveLength(1))
    pickSample(SAMPLE, 'S3')
    await until(() => expect(options(LAB)).toEqual(['L3']))

    held.S1.release()
    await settle()
    expect(options(LAB)).toEqual(['L3'])
  })

  it('clears a value picked from the old list while the new one was on its way, if the new one lacks it', async () => {
    await load('FILTER_PICKED_MEANWHILE_FORM')
    await until(() => expect(options(LAB)).toEqual(['L1', 'L2', 'L3']))
    hold('S2')
    pickSample(SAMPLE, 'S2')
    await until(() => expect(filterCalls()).toHaveLength(1))
    pick(LAB, 'L1')
    await until(() => expect(select(DEPT)).not.toBeNull())

    held.S2.release()
    await until(() => expect(options(LAB)).toEqual(['L2']))
    await settle()
    expect(select(LAB).value).toBe('')
    expect(select(DEPT)).toBeNull()
    expect(lab('FILTER_PICKED_MEANWHILE_FORM').LAB_OBJ_ID).toBeUndefined()
  })

  it('reads the field from its own row in an array', async () => {
    const arrayMethod = { type: 'object', properties: { LAB_REQUEST: { type: 'array', items: labRequest } } }
    mountForm({ id: 'FILTER_ARRAY_FORM', method: arrayMethod, uiSchemaConfigMethod: { LAB_REQUEST: { items: labChain } }, tableFormDataMethod: {} })
    await until(() => expect(find('.array-item-add button')).not.toBeNull())
    const add = async (row) => {
      find('[id="root_LAB_REQUEST"] .array-item-add button').click()
      await until(() => expect(select(`root_LAB_REQUEST_${row}_LAB_OBJ_ID`)).not.toBeNull())
    }
    await add(0)
    await add(1)

    pickSample('root_LAB_REQUEST_1_SAMPLE_TYPE', 'S3')
    await until(() => expect(options('root_LAB_REQUEST_1_LAB_OBJ_ID')).toEqual(['L3']))
    expect(options('root_LAB_REQUEST_0_LAB_OBJ_ID')).toEqual(['L1', 'L2', 'L3'])

    pickSample('root_LAB_REQUEST_0_SAMPLE_TYPE', 'S2')
    await until(() => expect(options('root_LAB_REQUEST_0_LAB_OBJ_ID')).toEqual(['L2']))
    expect(options('root_LAB_REQUEST_1_LAB_OBJ_ID')).toEqual(['L3'])
  })
})
