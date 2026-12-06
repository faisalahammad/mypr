import { isRepoFullName, isUuid, readJsonBody } from '@/lib/utils'

const jsonRequest = (text: string) => ({ json: () => Promise.resolve(JSON.parse(text)) }) as unknown as Request

describe('input validation helpers', () => {
  it('accepts only UUIDs', () => {
    expect(isUuid('3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a4b')).toBe(true)
    expect(isUuid('not-a-uuid')).toBe(false)
    expect(isUuid(42)).toBe(false)
  })

  it('accepts only owner/repo names', () => {
    expect(isRepoFullName('WordPress/wordpress-develop')).toBe(true)
    expect(isRepoFullName('pods-framework/pods.v2_x')).toBe(true)
    expect(isRepoFullName('no-slash')).toBe(false)
    expect(isRepoFullName('a/b/c')).toBe(false)
    expect(isRepoFullName({ toString: () => 'a/b' })).toBe(false)
  })

  it('returns an empty object for malformed or non-object JSON', async () => {
    await expect(readJsonBody(jsonRequest('{bad'))).resolves.toEqual({})
    await expect(readJsonBody(jsonRequest('[1,2]'))).resolves.toEqual({})
    await expect(readJsonBody(jsonRequest('{"a":1}'))).resolves.toEqual({ a: 1 })
  })
})
