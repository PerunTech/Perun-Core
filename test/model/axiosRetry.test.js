import { beforeEach, describe, expect, it, vi } from 'vitest'

// config.js reads window.server when it loads.
vi.hoisted(() => { globalThis.window = { server: 'http://backend' } })
vi.mock('../../frontend/model/index.js', () => ({ store: { dispatch: vi.fn() } }))

import axios, { AxiosError } from 'axios'
import '../../frontend/model/dataToRedux'

const lostConnection = (config) => new AxiosError('Network Error', 'ERR_NETWORK', config, {})
const withStatus = (status) => (config) =>
  new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, { status, data: {}, headers: {}, config })

describe('the retry on the shared axios', () => {
  const adapter = vi.fn()
  const failWith = (failure) => adapter.mockImplementation((config) => Promise.reject(failure(config)))

  beforeEach(() => { axios.defaults.adapter = adapter })

  it.each([
    ['a lost connection', lostConnection],
    ['a 503', withStatus(503)]
  ])('sends a POST once after %s, since the server may have handled it', async (_, failure) => {
    failWith(failure)
    await expect(axios.post('/save', 'data')).rejects.toBeInstanceOf(AxiosError)
    expect(adapter).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a lost connection', lostConnection],
    ['a 503', withStatus(503)]
  ])('sends a GET again after %s', async (_, failure) => {
    failWith(failure)
    await expect(axios.get('/read')).rejects.toBeInstanceOf(AxiosError)
    expect(adapter).toHaveBeenCalledTimes(2)
  })

  it('hands over the answer when the second GET gets through', async () => {
    adapter
      .mockImplementationOnce((config) => Promise.reject(lostConnection(config)))
      .mockImplementationOnce((config) => Promise.resolve({ status: 200, data: 'rows', headers: {}, config }))
    await expect(axios.get('/read')).resolves.toMatchObject({ data: 'rows' })
  })
})
