// @vitest-environment happy-dom
import { cleanUpEach, find, findAll, h, mount, settle, type, until } from '../../../elements/form/GenericForm/harness'
import axios from 'axios'
import md5 from 'md5'
import { beforeEach, expect, it, vi } from 'vitest'

const alerted = vi.hoisted(() => [])
vi.mock('../../../../frontend/client', async () => ({
  GenericForm: (await import('../../../../frontend/elements/form/GenericForm')).default,
  Loading: () => null
}))
vi.mock('../../../../frontend/elements', async (original) => ({
  ...await original(),
  alertUserResponse: (params) => alerted.push(params)
}))
import { ComponentManager } from '../../../../frontend/elements/ComponentManager'
import PasswordForm from '../../../../frontend/components/User Management/MyProfile/PasswordForm'

cleanUpEach()
beforeEach(() => {
  alerted.length = 0
  ComponentManager.cleanComponentReducerState('PASSWORD_FORM')
})

const hash = (value) => md5(value).toUpperCase()
const message = () => find('[role=alert]')?.textContent
const submit = () => find('#save_form_btn').click()

const open = async (props) => {
  mount(h(PasswordForm, { svSession: 'sid', username: 'n.beridze', ...props }))
  await until(() => expect(find('#root_confUserPassword')).not.toBeNull())
}
const fill = async (values) => {
  for (const [name, value] of Object.entries(values)) {
    type(find(`#root_${name}`), value)
    await until(() => expect(find(`#root_${name}`).value).toBe(value))
  }
}

it('asks for the old password, the new one and the new one again, in that order', async () => {
  await open()
  expect([...findAll('input')].map(input => [input.id, input.autocomplete])).toEqual([
    ['root_oldPassword', 'current-password'], ['root_userPassword', 'new-password'], ['root_confUserPassword', 'new-password']
  ])
  expect([...findAll('fieldset > .form-group')].map(group => group.style.order)).toEqual(['1', '2', '3'])
})

it('says the passwords do not match, sends nothing, and drops the message on the next change', async () => {
  const post = vi.spyOn(axios, 'post')
  await open()
  await fill({ oldPassword: 'old', userPassword: 'one', confUserPassword: 'two' })
  submit()
  await until(() => expect(message()).toBe('perun.my_profile.password_dont'))
  const confirm = find('#root_confUserPassword')
  expect(confirm.getAttribute('aria-invalid')).toBe('true')
  expect(confirm.getAttribute('aria-describedby')).toBe(find('[role=alert]').id)
  expect(find('#root_userPassword').hasAttribute('aria-invalid')).toBe(false)
  type(confirm, 'one')
  await until(() => expect(message()).toBeUndefined())
  expect(confirm.value).toBe('one')
  expect(post).not.toHaveBeenCalled()
})

it('sends the hashes and closes when the server agrees', async () => {
  const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { type: 'SUCCESS' } })
  const onClose = vi.fn()
  await open({ onClose })
  await fill({ oldPassword: 'old', userPassword: 'new', confUserPassword: 'new' })
  submit()
  await until(() => expect(onClose).toHaveBeenCalledOnce())
  const [url, body] = post.mock.calls[0]
  expect(url).toBe('http://backend/WsAdminConsole/changePassword/sid')
  expect(JSON.parse(body)).toEqual({ userName: 'n.beridze', oldPassword: hash('old'), userPassword: hash('new'), confUserPassword: hash('new') })
  expect(alerted).toHaveLength(1)
})

it.each([
  ['the server refuses', () => Promise.resolve({ data: { type: 'ERROR' } })],
  ['the request fails', () => Promise.reject(new Error('500'))]
])('stays open with what was typed when %s', async (_, answer) => {
  vi.spyOn(axios, 'post').mockImplementation(answer)
  const onClose = vi.fn()
  await open({ onClose })
  await fill({ oldPassword: 'old', userPassword: 'new', confUserPassword: 'new' })
  submit()
  await until(() => expect(alerted).toHaveLength(1))
  await settle()
  expect(onClose).not.toHaveBeenCalled()
  expect([...findAll('input')].map(input => input.value)).toEqual(['old', 'new', 'new'])
})

it('closes on Cancel', async () => {
  const onClose = vi.fn()
  await open({ onClose })
  const cancel = find('#custom_btn_generic_form')
  expect(cancel.textContent).toBe('perun.my_profile.cancel')
  cancel.click()
  expect(onClose).toHaveBeenCalledOnce()
})

it('shows and hides one password at a time', async () => {
  await open()
  const eye = find('.my-profile-toggle-visibility')
  expect(eye.getAttribute('aria-label')).toBe('perun.my_profile.show_password')
  eye.click()
  await until(() => expect(eye.getAttribute('aria-label')).toBe('perun.my_profile.hide_password'))
  expect([...findAll('input')].map(input => input.type)).toEqual(['text', 'password', 'password'])
})

it("hands a new person's passwords over instead of sending them, with no old one and no Cancel", async () => {
  const post = vi.spyOn(axios, 'post')
  const onSave = vi.fn()
  await open({ isNewUser: true, onSave })
  expect(find('#root_oldPassword')).toBeNull()
  expect(find('#custom_btn_generic_form')).toBeNull()
  await fill({ userPassword: 'one', confUserPassword: 'two' })
  submit()
  await until(() => expect(message()).toBe('perun.my_profile.password_dont'))
  expect(onSave).not.toHaveBeenCalled()
  await fill({ confUserPassword: 'one' })
  submit()
  await until(() => expect(onSave).toHaveBeenCalledWith({ userPassword: 'one', confUserPassword: 'one' }))
  expect(post).not.toHaveBeenCalled()
})
