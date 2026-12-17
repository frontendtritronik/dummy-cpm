import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { getRoleApiErrorMessage, isDuplicateRoleNameError } from './role-error'

function makeAxiosError(status: number, data: unknown) {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      statusText: 'Bad Request',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data,
    },
  )
}

describe('role-error helpers', () => {
  it('identifies duplicate role name only when HTTP 400 includes Problem Details duplicate indicator', () => {
    expect(
      isDuplicateRoleNameError(
        makeAxiosError(400, {
          status: 400,
          title: 'Bad Request',
          type: '/business-error',
          code: 400,
          instance: '/api/v2/user-management/roles',
          detail: 'Failed creating role, role already exists: Example Viewer',
          meta: { timestamp: '2026-11-25T07:00:01Z' },
        }),
      ),
    ).toBe(true)

    expect(
      isDuplicateRoleNameError(
        makeAxiosError(400, {
          status: 400,
          code: 'DUPLICATE_ROLE_NAME',
          detail: 'Constraint violation',
        }),
      ),
    ).toBe(true)

    expect(
      isDuplicateRoleNameError(
        makeAxiosError(400, {
          status: 400,
          code: 400,
          type: '/business-error',
          detail: 'Invalid request body',
        }),
      ),
    ).toBe(false)

    expect(
      isDuplicateRoleNameError(
        makeAxiosError(409, {
          status: 409,
          detail: 'Role name already exists',
        }),
      ),
    ).toBe(false)
  })

  it('extracts safe problem details message or falls back cleanly', () => {
    expect(
      getRoleApiErrorMessage(
        makeAxiosError(500, { detail: 'Unable to persist role permissions' }),
        'Fallback error',
      ),
    ).toBe('Unable to persist role permissions')

    expect(
      getRoleApiErrorMessage(makeAxiosError(400, {}), 'Failed to save role'),
    ).toBe('Failed to save role')
  })
})
