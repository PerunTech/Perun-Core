import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fileSuffix, templateUrl } from '../../../frontend/elements/DocumentAttachments/attachments'
import { documentAttachments } from '../../../frontend/elements/DocumentAttachments'

beforeEach(() => {
  vi.stubGlobal('window', { server: '/services', location: { href: 'https://host.example/app/' } })
})

describe('fileSuffix', () => {
  it.each([
    ['scan.PNG', 'png'],
    ['archive.tar.gz', 'gz'],
    ['.pdf', 'pdf'],
    ['README', undefined],
    ['trailing.', undefined],
    [null, undefined],
    [undefined, undefined],
  ])('reads %s as %s', (name, suffix) => {
    expect(fileSuffix(name)).toBe(suffix)
  })
})

describe('documentAttachments urls', () => {
  it('encodes each part of the owner and of the file', () => {
    const endpoint = documentAttachments.endpoint({ session: 'a/b', context: 'c d', table: 'T', objectId: 42 })
    expect(endpoint).toBe('/services/WsDocumentAttachments/a%2Fb/c%20d/T/42')
    expect(documentAttachments.fileUrl(endpoint, 'A&B', '1/2')).toBe(endpoint + '/A%26B/1%2F2')
  })
})

describe('templateUrl', () => {
  it('fills in the session and object id under the services root', () => {
    expect(templateUrl('/WsReport/%TOKEN%/x/%OBJECT_ID%', 'a b', '4/2'))
      .toBe('https://host.example/services/WsReport/a%20b/x/4%2F2')
  })

  it('takes a services root with trailing slashes or on another origin', () => {
    window.server = '/services//'
    expect(templateUrl('/WsReport/1', 's', 1)).toBe('https://host.example/services/WsReport/1')
    window.server = 'https://api.example/services'
    expect(templateUrl('/WsReport/1', 's', 1)).toBe('https://api.example/services/WsReport/1')
  })

  it.each([
    ['no path', undefined],
    ['a number', 42],
    ['a relative path', 'WsReport/1'],
    ['a protocol-relative path', '//evil.example/x'],
    ['a full url', 'https://evil.example/x'],
    ['a backslash', '/WsReport\\..\\x'],
    ['a control character', '/WsReport/\n1'],
    ['dot segments out of the root', '/Reports/../../outside'],
    ['encoded dot segments', '/Reports/%2e%2e/%2E%2E/outside'],
    ['a sibling that shares the prefix', '/a/../../services-old/x'],
  ])('refuses %s', (_, path) => {
    expect(templateUrl(path, 's', 1)).toBeUndefined()
  })
})
