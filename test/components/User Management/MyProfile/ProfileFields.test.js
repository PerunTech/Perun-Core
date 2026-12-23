// @vitest-environment happy-dom
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { IntlProvider } from 'react-intl'
import { expect, it, vi } from 'vitest'

vi.mock('../../../../frontend/elements', () => ({ Icon: () => null }))
vi.mock('../../../../frontend/elements/fieldHelp/HelpFieldTemplate', () => ({ default: () => null }))
import { profileTemplates } from '../../../../frontend/components/User Management/MyProfile/ProfileFields'

const property = (name) => ({ name, content: h('i', { key: name }, name) })
const draw = (uiSchema) => {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(h(IntlProvider, { locale: 'en', messages: { 'perun.my_profile.only_admin': 'locked:' } },
    h(profileTemplates.ObjectFieldTemplate, { idSchema: { $id: 'root' }, uiSchema, properties: ['USER_TYPE', 'FIRST_NAME', 'PIN', 'E_MAIL'].map(property) })))
  return [...host.querySelectorAll('i, p')].map(el => el.textContent)
}

it('puts the fields the user can change first, then a note and the read-only ones', () => {
  expect(draw({ USER_TYPE: { 'ui:readonly': true }, PIN: { 'ui:readonly': true } }))
    .toEqual(['FIRST_NAME', 'E_MAIL', 'locked:', 'USER_TYPE', 'PIN'])
})

it('leaves the note out when nothing is read-only', () => {
  expect(draw({})).toEqual(['USER_TYPE', 'FIRST_NAME', 'PIN', 'E_MAIL'])
  expect(draw(undefined)).toHaveLength(4)
})
