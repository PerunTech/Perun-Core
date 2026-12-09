import { describe, expect, it } from 'vitest'
import { admConsoleFormData } from '../../../frontend/model/reducers/admConsoleFormData'

const add = (state, payload) => admConsoleFormData(state, { type: 'ADD_ADM_CONSOLE_FORM_DATA', payload })

describe('admConsoleFormData', () => {
  it('keeps one table record: a new table confirmed again replaces the first', () => {
    let state = add([], { recordType: 'TABLE', TABLE_NAME: 'A' })
    state = add(state, { recordType: 'FIELD', FIELD_NAME: 'PKID' })
    state = add(state, { recordType: 'TABLE', TABLE_NAME: 'A', CACHE_SIZE: 5000 })
    expect(state).toEqual([{ recordType: 'FIELD', FIELD_NAME: 'PKID' }, { recordType: 'TABLE', TABLE_NAME: 'A', CACHE_SIZE: 5000 }])
  })

  it('adds every new field and replaces an existing one by OBJECT_ID', () => {
    let state = add([], { recordType: 'FIELD', OBJECT_ID: 0, FIELD_NAME: 'A' })
    state = add(state, { recordType: 'FIELD', OBJECT_ID: 0, FIELD_NAME: 'B' })
    state = add(state, { recordType: 'FIELD', OBJECT_ID: 7, FIELD_NAME: 'C' })
    state = add(state, { recordType: 'FIELD', OBJECT_ID: 7, FIELD_NAME: 'D' })
    expect(state.map(item => item.FIELD_NAME)).toEqual(['A', 'B', 'D'])
  })
})
