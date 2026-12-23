import { expect, it } from 'vitest'
import { isPhoto } from '../../../../frontend/components/User Management/MyProfile/photo'

it.each([
  ['JPEG from most programs', [0xff, 0xd8, 0xff, 0xe0]],
  ['JPEG from a camera', [0xff, 0xd8, 0xff, 0xe1]],
  ['JPEG without an app segment', [0xff, 0xd8, 0xff, 0xdb]],
  ['JPEG from Photoshop', [0xff, 0xd8, 0xff, 0xee]],
  ['PNG', [0x89, 0x50, 0x4e, 0x47]],
  ['GIF', [0x47, 0x49, 0x46, 0x38]]
])('takes a %s', (_, bytes) => expect(isPhoto(new Uint8Array(bytes))).toBe(true))

it.each([
  ['PDF', [0x25, 0x50, 0x44, 0x46]],
  ['WebP', [0x52, 0x49, 0x46, 0x46]],
  ['cut-off file', [0xff, 0xd8]],
  ['empty file', []]
])('refuses a %s', (_, bytes) => expect(isPhoto(new Uint8Array(bytes))).toBe(false))
