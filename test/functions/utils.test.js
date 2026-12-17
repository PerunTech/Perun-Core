// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'

// utils.js loads the store, and config.js reads window.server when it loads
vi.hoisted(() => {
  window.server = 'http://backend'
})
vi.mock('../../frontend/components/ComponentsIndex', () => ({ Loading: () => null }))

import {
  flattenObject, getObjectValueByKey, jsonToURI, locateArrayField, locateField, schemaAtPath, setInputFilter, uiSchemaAtPath
} from '../../frontend/functions/utils'

describe('getObjectValueByKey', () => {
  it('finds a key at the top level or in a nested object', () => {
    expect(getObjectValueByKey({ GPS_NORTH: '41°59\'00\'\'' }, 'GPS_NORTH')).toBe('41°59\'00\'\'')
    expect(getObjectValueByKey({ LOCATION: { COORDS: { GPS_EAST: '21' } } }, 'GPS_EAST')).toBe('21')
    expect(getObjectValueByKey({ ITEMS: [{ NAME: 'a' }, { QTY: 5 }] }, 'QTY')).toBe(5)
  })

  it('returns the first match it comes to', () => {
    expect(getObjectValueByKey({ A: { X: 1 }, B: { X: 2 } }, 'X')).toBe(1)
    expect(getObjectValueByKey({ X: 0, A: { X: 2 } }, 'X')).toBe(0)
  })

  it('returns undefined for a key that is not there', () => {
    expect(getObjectValueByKey({ A: 1, B: { C: 'x' } }, 'X')).toBeUndefined()
  })

  it('returns undefined for missing or non-object data', () => {
    expect(getObjectValueByKey(undefined, 'X')).toBeUndefined()
    expect(getObjectValueByKey(null, 'X')).toBeUndefined()
    expect(getObjectValueByKey('GPS_NORTH', 'GPS_NORTH')).toBeUndefined()
    expect(getObjectValueByKey(5, 'X')).toBeUndefined()
  })

  it('looks past null and other non-object values at any depth', () => {
    expect(getObjectValueByKey({ A: null, B: 'text', C: 3, D: { E: null, X: 'found' } }, 'X')).toBe('found')
    expect(getObjectValueByKey({ A: { B: null } }, 'X')).toBeUndefined()
  })
})

const sampleForm = {
  type: 'object',
  properties: {
    NOTE: { type: 'string' },
    lab: { type: 'string' },
    lab_request: {
      type: 'array',
      items: { type: 'object', properties: { LAB_OBJ_ID: { type: 'string' }, DEPARTMENT: { type: 'string' } } }
    },
    inspection_sample: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          'inspection_sample.basic_info': { type: 'object', properties: { SAMPLE_TYPE: { type: 'string' } } }
        },
        allOf: [{ if: {}, then: { properties: { EXTRA_INFO: { type: 'string' } } } }]
      }
    }
  }
}

describe('locateArrayField', () => {
  it('finds a field in an array at the root', () => {
    const schema = { type: 'array', items: { type: 'object', properties: { DEPARTMENT: { type: 'string' } } } }
    expect(locateArrayField(schema, 'root_12_DEPARTMENT')).toEqual({ arrayPath: [], index: 12, itemPath: [], field: 'DEPARTMENT' })
  })

  it('finds a field in an array inside the form, past a shorter key that shares its start', () => {
    expect(locateArrayField(sampleForm, 'root_lab_request_0_LAB_OBJ_ID'))
      .toEqual({ arrayPath: ['lab_request'], index: 0, itemPath: [], field: 'LAB_OBJ_ID' })
  })

  it('finds a field in a section of an array item, keeping the dot in its key', () => {
    expect(locateArrayField(sampleForm, 'root_inspection_sample_3_inspection_sample.basic_info_SAMPLE_TYPE'))
      .toEqual({ arrayPath: ['inspection_sample'], index: 3, itemPath: ['inspection_sample.basic_info'], field: 'SAMPLE_TYPE' })
  })

  it('finds a field that only an allOf branch declares', () => {
    expect(locateArrayField(sampleForm, 'root_inspection_sample_0_EXTRA_INFO'))
      .toEqual({ arrayPath: ['inspection_sample'], index: 0, itemPath: [], field: 'EXTRA_INFO' })
  })

  it('returns null outside an array and for an ID the schema does not have', () => {
    expect(locateArrayField(sampleForm, 'root_NOTE')).toBeNull()
    expect(locateArrayField(sampleForm, 'root_lab_request_0_NOPE')).toBeNull()
    expect(locateArrayField(sampleForm, undefined)).toBeNull()
  })
})

describe('locateField', () => {
  const sectioned = {
    type: 'object',
    properties: {
      'cp.scope': { type: 'object', properties: { REGION_CODE: { type: 'string' } } },
      'cp.lab_request': {
        type: 'object',
        properties: { LAB_OBJ_ID: { type: 'string' }, PURPOSE: { type: 'string' } },
        allOf: [{ if: { properties: { PURPOSE: { const: 'ABORT' } } }, then: { properties: { PACKAGE: { type: 'string' } } } }]
      }
    }
  }

  it('finds a field at the root and in a section, keeping the dot in the section key', () => {
    expect(locateField(sampleForm, 'root_NOTE')).toEqual(['NOTE'])
    expect(locateField(sectioned, 'root_cp.scope_REGION_CODE')).toEqual(['cp.scope', 'REGION_CODE'])
    expect(locateField(sectioned, 'root_cp.lab_request_LAB_OBJ_ID')).toEqual(['cp.lab_request', 'LAB_OBJ_ID'])
  })

  it('finds a field that only an allOf branch of a section declares', () => {
    expect(locateField(sectioned, 'root_cp.lab_request_PACKAGE')).toEqual(['cp.lab_request', 'PACKAGE'])
  })

  it('returns null inside an array and for an ID the schema does not have', () => {
    expect(locateField(sampleForm, 'root_lab_request_0_LAB_OBJ_ID')).toBeNull()
    expect(locateField(sectioned, 'root_cp.scope_NOPE')).toBeNull()
    expect(locateField(sectioned, undefined)).toBeNull()
  })
})

describe('schemaAtPath and uiSchemaAtPath', () => {
  it('step into an array item by index', () => {
    const uiSchema = { inspection_sample: { items: { 'inspection_sample.basic_info': { SAMPLE_TYPE: { codelistName: 'FOOD_SAMPLE_TYPE' } } } } }
    const path = ['inspection_sample', 0, 'inspection_sample.basic_info']
    expect(schemaAtPath(sampleForm, path).properties.SAMPLE_TYPE).toEqual({ type: 'string' })
    expect(uiSchemaAtPath(uiSchema, path).SAMPLE_TYPE.codelistName).toBe('FOOD_SAMPLE_TYPE')
  })
})

describe('flattenObject', () => {
  it('lifts the fields of every group to the top, however deep', () => {
    const formData = { NAME: 'Petrovec', 'holding.info': { TYPE: '3', address: { VILLAGE: 'Ognjanci' } } }
    expect(flattenObject(formData)).toEqual({ NAME: 'Petrovec', TYPE: '3', VILLAGE: 'Ognjanci' })
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty string', ''],
    ['zero', 0],
    ['false', false],
  ])('keeps a field that is %s', (_name, value) => {
    expect(flattenObject({ basic: { FIELD: value } })).toStrictEqual({ FIELD: value })
  })

  it.each([
    ['a group after the field', { STATUS: 'top', basic: { STATUS: 'nested' } }, 'nested'],
    ['a field after the group', { basic: { STATUS: 'nested' }, STATUS: 'top' }, 'top'],
    ['two groups', { first: { STATUS: '1' }, second: { STATUS: '2' } }, '2'],
  ])('keeps the last value of a repeated name: %s', (_name, formData, expected) => {
    expect(flattenObject(formData)).toEqual({ STATUS: expected })
  })

  it('spreads a list over its indexes', () => {
    expect(flattenObject({ SPECIES: ['cattle', 'sheep'] })).toEqual({ 0: 'cattle', 1: 'sheep' })
  })

  it('has nothing to show for an empty group', () => {
    expect(flattenObject({})).toEqual({})
    expect(flattenObject({ basic: {}, NAME: 'Petrovec' })).toEqual({ NAME: 'Petrovec' })
  })

  it('leaves the form data as it was', () => {
    const formData = { basic: { TYPE: '3' } }
    flattenObject(formData)
    expect(formData).toEqual({ basic: { TYPE: '3' } })
  })
})

describe('jsonToURI', () => {
  it('joins several plain fields with & in the order of the object', () => {
    const json = { name: 'John', age: 30, city: 'NYC' }
    expect(jsonToURI(json)).toBe('name=John&age=30&city=NYC')
  })

  it('percent encodes names and values with special characters', () => {
    const json = { 'field name': 'a&b=c', VILLAGE: 'Жито' }
    expect(jsonToURI(json)).toBe('field%20name=a%26b%3Dc&VILLAGE=%D0%96%D0%B8%D1%82%D0%BE')
  })

  it('leaves out fields that are undefined', () => {
    const json = { a: 'value', b: undefined, c: 'other' }
    expect(jsonToURI(json)).toBe('a=value&c=other')
  })

  it.each([
    ['null', null, 'key=null'],
    ['zero', 0, 'key=0'],
    ['false', false, 'key=false'],
    ['empty string', '', 'key='],
  ])('keeps %s as text', (_name, value, expected) => {
    const json = { key: value }
    expect(jsonToURI(json)).toBe(expected)
  })

  it('leaves out inherited properties from Object.create', () => {
    const proto = { inherited: 'yes' }
    const json = Object.create(proto)
    json.own = 'value'
    expect(jsonToURI(json)).toBe('own=value')
  })

  it('returns an empty string for an empty object', () => {
    expect(jsonToURI({})).toBe('')
  })

  describe('with shouldStringify true', () => {
    it('sends a nested object as encoded JSON', () => {
      const json = { nested: { a: 1, b: 2 } }
      expect(jsonToURI(json, true)).toBe('nested=%7B%22a%22%3A1%2C%22b%22%3A2%7D')
    })

    it('sends an array as comma separated values', () => {
      const json = { arr: [1, 2, 3] }
      expect(jsonToURI(json, true)).toBe('arr=1%2C2%2C3')
    })

    it('sends text and numbers as they are', () => {
      expect(jsonToURI({ str: 'hello', num: 42 }, true)).toBe('str=hello&num=42')
    })
  })

  describe('with shouldStringify left out', () => {
    it('sends a nested object as the text [object Object]', () => {
      const json = { nested: { a: 1 } }
      expect(jsonToURI(json)).toBe('nested=%5Bobject%20Object%5D')
    })

    it('sends an array as comma separated values', () => {
      const json = { arr: [1, 2, 3] }
      expect(jsonToURI(json)).toBe('arr=1%2C2%2C3')
    })
  })
})

describe('setInputFilter', () => {
  const createElement = (value) => Object.assign(new EventTarget(), {
    value,
    selectionStart: 0,
    selectionEnd: 0,
    setSelectionRange: vi.fn(),
  })

  it('keeps a value the filter accepts and does not call setSelectionRange', () => {
    const element = createElement('123')
    setInputFilter(element, (value) => /^\d*$/.test(value))
    element.dispatchEvent(new Event('input'))
    expect(element.value).toBe('123')
    expect(element.setSelectionRange).not.toHaveBeenCalled()
  })

  it('puts back the last accepted value with the selection it had', () => {
    const element = createElement('')
    setInputFilter(element, (value) => /^\d*$/.test(value))
    element.value = '123'
    element.selectionStart = 1
    element.selectionEnd = 2
    element.dispatchEvent(new Event('input'))
    element.value = 'abc123'
    element.selectionStart = 4
    element.selectionEnd = 5
    element.dispatchEvent(new Event('input'))
    expect(element.value).toBe('123')
    expect(element.setSelectionRange).toHaveBeenCalledWith(1, 2)
  })

  it('after two accepted values, a refused one goes back to the second', () => {
    const element = createElement('')
    setInputFilter(element, (value) => /^\d*$/.test(value))
    element.value = '123'
    element.dispatchEvent(new Event('input'))
    element.value = '456'
    element.dispatchEvent(new Event('input'))
    element.value = 'abc'
    element.dispatchEvent(new Event('input'))
    expect(element.value).toBe('456')
  })

  it('empties a refused value when none was accepted before, and does not call setSelectionRange', () => {
    const element = createElement('abc')
    setInputFilter(element, (value) => /^\d*$/.test(value))
    element.dispatchEvent(new Event('input'))
    expect(element.value).toBe('')
    expect(element.setSelectionRange).not.toHaveBeenCalled()
  })

  it.each([
    'input',
    'keydown',
    'keyup',
    'mousedown',
    'mouseup',
    'select',
    'contextmenu',
    'drop',
  ])('listens to %s', (eventName) => {
    const element = createElement('abc')
    setInputFilter(element, (value) => /^\d*$/.test(value))
    element.dispatchEvent(new Event(eventName))
    expect(element.value).toBe('')
  })

  it('ignores events outside the list such as focus', () => {
    const element = createElement('abc')
    setInputFilter(element, (value) => /^\d*$/.test(value))
    element.dispatchEvent(new Event('focus'))
    expect(element.value).toBe('abc')
  })
})
