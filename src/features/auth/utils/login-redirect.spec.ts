import { describe, expect, it } from 'vitest'
import { resolveSafeLoginRedirect } from './login-redirect'

const origin = 'https://app.example.test'

describe('safe login return URL', () => {
  it.each([
    ['/users/profile?tab=security#otp', '/users/profile?tab=security#otp'],
    ['/users/', '/users/'],
    [
      origin + '/users/profile?tab=security#otp',
      '/users/profile?tab=security#otp',
    ],
    ['/', '/'],
  ])('keeps registered internal destination %s', (value, expected) => {
    expect(resolveSafeLoginRedirect(value, origin)).toBe(expected)
  })

  it.each([
    undefined,
    '',
    'https://outside.example.test/users/profile',
    '//outside.example.test',
    'javascript:alert(1)',
    'data:text/html,example',
    '/\\outside.example.test',
    '/login',
    '/login?redirect=/users/profile',
    '/login/loop',
    '/not-a-route',
    '/%2f%2foutside.example.test',
    'https://user:password@app.example.test/users/profile',
  ])('falls back for unsafe or unregistered destination %s', (value) => {
    expect(resolveSafeLoginRedirect(value, origin)).toBe('/')
  })
})
