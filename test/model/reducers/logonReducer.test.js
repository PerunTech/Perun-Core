import { describe, expect, it } from 'vitest'
import logonReducer from '../../../frontend/model/reducers/logonReducer'
import a from '../../../frontend/model/actionNames.json'

const filled = {
  isBusy: true,
  svSession: 'old-token',
  title: 'Old title',
  message: 'Old message',
  status: 'old',
  saml: true,
  accessAdminConsole: true,
  data: { PIN: 'old' },
  config: { theme: 'old' }
}

const reply = { title: 'New title', message: 'New message', type: 'new' }
const login = { ...reply, data: { token: 'new-token', farmer: { PIN: 'new' }, configuration: { theme: 'new' } } }
const shown = { title: 'New title', message: 'New message', status: 'new' }
const cleared = { svSession: undefined, title: undefined, message: undefined, status: undefined }

describe('logonReducer', () => {
  it('starts signed out', () => {
    expect(logonReducer(undefined, { type: 'UNKNOWN' })).toEqual({
      ...cleared, isBusy: false, saml: false, accessAdminConsole: false, data: {}
    })
  })

  it('returns the same state for an unknown action', () => {
    expect(logonReducer(filled, { type: 'UNKNOWN' })).toBe(filled)
  })

  it.each([
    'loginPending',
    'registerPending',
    'recoverPassPending',
    'changePassPending',
    'changeEmailPending',
    'activateUserPending',
    'logoutUserPending'
  ])('%s turns busy on and clears the session and the last message', (name) => {
    expect(logonReducer({ ...filled, isBusy: false }, { type: a[name] })).toEqual({ ...filled, ...cleared, isBusy: true })
  })

  it.each([
    'loginRejected',
    'registerRejected',
    'recoverPassRejected',
    'changePassRejected',
    'changeEmailRejected',
    'activateUserRejected',
    'logoutUserRejected',
    'registerFulfilled',
    'recoverPassFulfilled',
    'changePassFulfilled',
    'changeEmailFulfilled',
    'activateUserFulfilled'
  ])('%s clears the session and shows the reply', (name) => {
    expect(logonReducer(filled, { type: a[name], payload: reply })).toEqual({
      ...filled, ...shown, isBusy: false, svSession: undefined
    })
  })

  it('loginFulfilled takes the token, the farmer and the configuration', () => {
    expect(logonReducer(filled, { type: a.loginFulfilled, payload: login })).toEqual({
      ...filled, ...shown, isBusy: false, svSession: 'new-token', data: { PIN: 'new' }, config: { theme: 'new' }
    })
  })

  it('loginSAML also takes the saml flag', () => {
    const payload = { ...login, saml: true }
    expect(logonReducer({ ...filled, saml: false }, { type: a.loginSAML, payload })).toEqual({
      ...filled, ...shown, isBusy: false, svSession: 'new-token', data: { PIN: 'new' }, config: { theme: 'new' }, saml: true
    })
  })

  it('loginCustom keeps the whole data object and the old configuration', () => {
    expect(logonReducer(filled, { type: a.loginCustom, payload: login })).toEqual({
      ...filled,
      ...shown,
      isBusy: false,
      svSession: 'new-token',
      data: { token: 'new-token', farmer: { PIN: 'new' }, configuration: { theme: 'new' } }
    })
  })

  it('logoutUserFulfilled signs out but keeps data and config', () => {
    expect(logonReducer(filled, { type: a.logoutUserFulfilled })).toEqual({
      ...filled, ...cleared, isBusy: false, saml: false, accessAdminConsole: false
    })
  })

  it('accessAdminConsole sets only its own flag', () => {
    expect(logonReducer(filled, { type: 'accessAdminConsole', payload: false })).toEqual({ ...filled, accessAdminConsole: false })
  })
})
