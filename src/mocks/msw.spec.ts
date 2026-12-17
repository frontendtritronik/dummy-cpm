import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw/http'
import { apiClient } from '@/lib/axios'
import { resetMockMonitoringInstancesStore } from '@/features/instances/mocks/instances.handlers'
import { resetMockMonitoringJobsStore } from '@/features/jobs/mocks/jobs.handlers'
import { resetMockRolesStore } from '@/features/roles/mocks/roles.handlers'
import { resetMockUsersStore } from '@/features/users/mocks/users.handlers'
import { baselineResponse } from './fixtures'
import { handlers, selectBrowserHandlers } from './handlers'
import { server } from './server'

vi.mock('@/app/env', () => ({
  env: {
    VITE_API_URL: 'http://localhost:3000/api',
    VITE_AUTH_STRATEGY: 'cookie',
  },
}))

vi.mock('@/features/auth', () => ({
  authSession: {
    getToken: vi.fn(),
    expire: vi.fn(),
  },
}))

describe('MSW baseline', () => {
  afterEach(() => {
    resetMockRolesStore()
    resetMockUsersStore()
    resetMockMonitoringJobsStore()
    resetMockMonitoringInstancesStore()
  })

  it('handles an application HTTP client request with a synthetic response', async () => {
    await expect(apiClient.get('/__mocks__/baseline')).resolves.toEqual(
      baselineResponse,
    )
  })

  it('applies a per-test handler override', async () => {
    const overrideResponse = { marker: 'msw-test-override' }
    server.use(
      http.get('*/__mocks__/baseline', () =>
        HttpResponse.json(overrideResponse),
      ),
    )

    await expect(apiClient.get('/__mocks__/baseline')).resolves.toEqual(
      overrideResponse,
    )
  })

  it('resets handler overrides between tests', async () => {
    await expect(apiClient.get('/__mocks__/baseline')).resolves.toEqual(
      baselineResponse,
    )
  })

  it('fails when a request has no registered handler', async () => {
    await expect(apiClient.get('/__mocks__/unhandled')).rejects.toThrow()
  })

  it('grants READ_ROLE on MSW dev login and serves mock roles list data', async () => {
    const verifyRes = (await apiClient.post(
      '/v2/user-management/public/auth/otp/verify',
      { otpToken: 'synthetic-challenge-token', otp: 123456 },
    )) as { data: { features: string[]; accessToken: string } }
    expect(verifyRes.data.features).toContain('READ_ROLE')

    const sessionRes = (await apiClient.get(
      '/v2/user-management/public/check-session',
      { params: { bearerToken: verifyRes.data.accessToken } },
    )) as { data: { features: string[] } }
    expect(sessionRes.data.features).toContain('READ_ROLE')

    const rolesRes = (await apiClient.get('/v2/user-management/roles', {
      params: { page: 0, size: 10 },
    })) as { data: { content: Array<{ name: string }> } }
    expect(rolesRes.data.content.length).toBeGreaterThan(0)

    expect(sessionRes.data.features).toContain('READ_USER')
    const usersRes = (await apiClient.get('/v2/user-management/users', {
      params: { page: 0, size: 10 },
    })) as { data: { content: Array<{ username: string }> } }
    expect(usersRes.data.content.length).toBeGreaterThan(0)

    expect(sessionRes.data.features).toContain('READ_MONITORING')
    const jobsRes = (await apiClient.get('/v1/observability/jobs', {
      params: { page: 0, size: 10 },
    })) as { data: { content: Array<{ jobName: string }> } }
    expect(jobsRes.data.content.length).toBeGreaterThan(0)
  })

  it('supports create, update (preserving null isActive), duplicate 400 Problem Details, and delete in role mock store', async () => {
    const createdRes = (await apiClient.post('/v2/user-management/roles', {
      name: 'Release Auditor',
      description: 'Audits releases',
      featuresId: [1001, 2001],
      isActive: true,
    })) as { data: { id: number; name: string; isActive: boolean } }
    expect(createdRes.data.name).toBe('Release Auditor')
    expect(createdRes.data.isActive).toBe(true)

    await expect(
      apiClient.post('/v2/user-management/roles', {
        name: 'release auditor',
        description: 'Duplicate name',
        featuresId: [1001],
        isActive: true,
      }),
    ).rejects.toMatchObject({
      response: {
        status: 400,
        data: {
          code: 400,
          type: '/business-error',
          detail: expect.stringContaining(
            'Failed creating role, role already exists:',
          ),
        },
      },
    })

    // Updating role 1006 (status: null) without isActive preserves null
    const updatedRes = (await apiClient.put('/v2/user-management/roles/1006', {
      name: 'Support Operator Updated',
      description: 'Keeps null status',
      featuresId: [1001],
    })) as { data: { id: number; name: string; isActive: boolean | null } }
    expect(updatedRes.data.name).toBe('Support Operator Updated')
    expect(updatedRes.data.isActive).toBeNull()

    await apiClient.delete(`/v2/user-management/roles/${createdRes.data.id}`)
    await expect(
      apiClient.get(`/v2/user-management/roles/${createdRes.data.id}`),
    ).rejects.toMatchObject({ response: { status: 404 } })
  })

  it('supports direct login without OTP via MSW dev handler for username direct', async () => {
    const loginRes = (await apiClient.post('/v2/user-management/public/login', {
      username: 'direct',
      password: 'synthetic-password',
    })) as {
      data: { accessToken: string; refreshToken: string; features: string[] }
    }
    expect(loginRes.data.accessToken).toBeTruthy()
    expect(loginRes.data.refreshToken).toBeTruthy()
    expect(loginRes.data.features).toContain('READ_ROLE')
    expect(loginRes.data.features).toContain('CREATE_USER')
    expect(loginRes.data.features).toContain('UPDATE_USER')
    expect(loginRes.data.features).toContain('DELETE_USER')
  })

  it('supports LOCAL/LDAP user creation, duplicate HTTP 400 invalidParams, and Role assignedUsers sync in mock store', async () => {
    const localRes = (await apiClient.post('/v2/user-management/users', {
      username: 'msw.local.user',
      loginMethod: 'LOCAL',
      role: 1002,
      fullName: 'MSW Local User',
      email: 'msw.local@example.invalid',
      phone: '+628123456789',
      organization: 'Example Org',
      department: 'Operations',
      position: 'Operator',
      isSendActivationLink: true,
    })) as { data: { id: string; status: string } }
    expect(localRes.data.status).toBe('PENDING')

    const ldapRes = (await apiClient.post('/v2/user-management/users', {
      username: 'msw.ldap.user',
      loginMethod: 'LDAP',
      role: 1002,
      fullName: 'MSW LDAP User',
      email: 'msw.ldap@example.invalid',
      phone: '+628123456780',
      organization: 'Example Org',
      department: 'Engineering',
      position: 'Engineer',
      isSendActivationLink: false,
    })) as { data: { id: string; status: string } }
    expect(ldapRes.data.status).toBe('ACTIVE')

    const usersList = (await apiClient.get('/v2/user-management/users', {
      params: { page: 0, size: 10, search: 'msw.local.user' },
    })) as { data: { content: Array<{ username: string; status: string }> } }
    expect(usersList.data.content[0]).toMatchObject({
      username: 'msw.local.user',
      status: 'PENDING',
    })

    const roleDetail = (await apiClient.get(
      '/v2/user-management/roles/1002',
    )) as { data: { userCount: number } }
    expect(roleDetail.data.userCount).toBe(2)

    const role1002UsersAfterCreate = (await apiClient.get(
      '/v2/user-management/roles/users/1002',
      { params: { page: 0, size: 10 } },
    )) as {
      data: {
        content: Array<{ username: string; status: string }>
        pageMeta: { totalElements: number }
      }
    }
    expect(role1002UsersAfterCreate.data.pageMeta.totalElements).toBe(2)
    expect(
      role1002UsersAfterCreate.data.content.map((u) => u.username),
    ).toEqual(['msw.ldap.user', 'msw.local.user'])

    await expect(
      apiClient.post('/v2/user-management/users', {
        username: 'MSW.LOCAL.USER',
        loginMethod: 'LOCAL',
        role: 1002,
        fullName: 'Duplicate User',
        email: 'msw.local@example.invalid',
        phone: '+628123456789',
        organization: 'Example Org',
        department: 'Operations',
        position: 'Operator',
        isSendActivationLink: true,
      }),
    ).rejects.toMatchObject({
      response: {
        status: 400,
        data: {
          code: 'INVALID_INPUT',
          invalidParams: expect.arrayContaining([
            { field: 'username', message: 'Username already exists.' },
            { field: 'email', message: 'Email already exists.' },
          ]),
        },
      },
    })
  })

  it('supports PUT edit, PENDING/ACTIVE/INACTIVE status toggle transitions, self-account 403, and DELETE in user mock store', async () => {
    const updatedRes = (await apiClient.put(
      '/v2/user-management/users/usr-sintetis-01',
      {
        role: 1002,
        email: 'budi.edited@example.invalid',
        phone: '+62811999888',
        organization: 'PT Edited',
        department: 'Security',
        position: 'Lead',
      },
    )) as { data: { id: string; email: string } }
    expect(updatedRes.data).toMatchObject({
      id: 'usr-sintetis-01',
      email: 'budi.edited@example.invalid',
    })

    const role1002AfterEdit = (await apiClient.get(
      '/v2/user-management/roles/1002',
    )) as { data: { userCount: number } }
    expect(role1002AfterEdit.data.userCount).toBe(1)

    const role1001AfterMove = (await apiClient.get(
      '/v2/user-management/roles/1001',
    )) as { data: { userCount: number } }
    expect(role1001AfterMove.data.userCount).toBe(2)

    const role1002UsersAfterMove = (await apiClient.get(
      '/v2/user-management/roles/users/1002',
      { params: { page: 0, size: 10 } },
    )) as { data: { content: Array<{ id: string; email: string }> } }
    expect(role1002UsersAfterMove.data.content).toEqual([
      expect.objectContaining({
        id: 'usr-sintetis-01',
        email: 'budi.edited@example.invalid',
      }),
    ])

    // Editing user data without changing role updates member record without changing userCount
    await apiClient.put('/v2/user-management/users/usr-sintetis-01', {
      role: 1002,
      email: 'budi.same-role@example.invalid',
      phone: '+62811999888',
      organization: 'PT Edited',
      department: 'Security',
      position: 'Lead',
    })
    const role1002SameRole = (await apiClient.get(
      '/v2/user-management/roles/1002',
    )) as { data: { userCount: number } }
    expect(role1002SameRole.data.userCount).toBe(1)

    const activatePending = (await apiClient.put(
      '/v2/user-management/users/status/usr-sintetis-02',
    )) as { data: string }
    expect(activatePending.data).toBe('User Account Activated')

    const deactivateActive = (await apiClient.put(
      '/v2/user-management/users/status/usr-sintetis-01',
    )) as { data: string }
    expect(deactivateActive.data).toBe('User Account Deactivated')

    const role1002AfterStatusToggle = (await apiClient.get(
      '/v2/user-management/roles/users/1002',
      { params: { page: 0, size: 10 } },
    )) as { data: { content: Array<{ email: string; status: string }> } }
    expect(role1002AfterStatusToggle.data.content[0]).toMatchObject({
      email: 'budi.same-role@example.invalid',
      status: 'INACTIVE',
    })
    const role1002CountAfterToggle = (await apiClient.get(
      '/v2/user-management/roles/1002',
    )) as { data: { userCount: number } }
    expect(role1002CountAfterToggle.data.userCount).toBe(1)

    const reactivateInactive = (await apiClient.put(
      '/v2/user-management/users/status/usr-sintetis-01',
    )) as { data: string }
    expect(reactivateInactive.data).toBe('User Reactivation Email Sent')

    await expect(
      apiClient.put('/v2/user-management/users/status/usr-1'),
    ).rejects.toMatchObject({ response: { status: 403 } })

    await apiClient.delete('/v2/user-management/users/usr-sintetis-01')
    await expect(
      apiClient.get('/v2/user-management/users/usr-sintetis-01'),
    ).rejects.toMatchObject({ response: { status: 404 } })

    const role1002AfterDelete = (await apiClient.get(
      '/v2/user-management/roles/1002',
    )) as { data: { userCount: number } }
    expect(role1002AfterDelete.data.userCount).toBe(0)

    const role1002UsersAfterDelete = (await apiClient.get(
      '/v2/user-management/roles/users/1002',
      { params: { page: 0, size: 10 } },
    )) as { data: { content: unknown[]; pageMeta: { totalElements: number } } }
    expect(role1002UsersAfterDelete.data.content).toEqual([])
    expect(role1002UsersAfterDelete.data.pageMeta.totalElements).toBe(0)

    // Explicit store reset restores initial seed fixtures for both Roles and Users
    resetMockRolesStore()
    resetMockUsersStore()

    const resetRole1001 = (await apiClient.get(
      '/v2/user-management/roles/1001',
    )) as { data: { userCount: number } }
    expect(resetRole1001.data.userCount).toBe(3)

    const resetUser01 = (await apiClient.get(
      '/v2/user-management/users/usr-sintetis-01',
    )) as { data: { email: string; status: string } }
    expect(resetUser01.data).toMatchObject({
      email: 'budi.contoh@example.invalid',
      status: 'ACTIVE',
    })
  })

  it('serves observability job detail, job-scoped instances, stateful PATCH updates, and validation/conflict responses', async () => {
    const jobId = '69f0b789-470a-417a-beef-27bf2e93df01'

    const detail = (await apiClient.get(`/v1/observability/jobs/${jobId}`)) as {
      data: {
        jobId: string
        jobName: string
        metadataRevision: string
        tags: string[]
      }
    }
    expect(detail.data).toMatchObject({
      jobId,
      jobName: 'Daily Usage',
      metadataRevision: 'rev-1',
      tags: ['usage'],
    })

    const instances = (await apiClient.get('/v1/observability/job-instances', {
      params: {
        jobId,
        page: 0,
        size: 10,
        sortBy: 'runCreatedAt',
        sortDir: 'desc',
      },
    })) as {
      data: {
        content: Array<{
          jobId: string
          airflowRunId: string
          runStatus: string
        }>
        pageMeta: { totalElements: number }
      }
    }
    expect(instances.data.pageMeta.totalElements).toBe(12)
    expect(instances.data.content).toHaveLength(10)
    expect(instances.data.content.every((item) => item.jobId === jobId)).toBe(
      true,
    )
    expect(instances.data.content[0]).toMatchObject({
      airflowRunId: 'scheduled__2026-12-02T03:00:00+00:00',
      runStatus: 'queued',
    })

    const patched = (await apiClient.patch(`/v1/observability/jobs/${jobId}`, {
      expectedMetadataRevision: 'rev-1',
      jobName: 'Daily Usage Updated',
      description: '',
      tags: ['usage', 'ops'],
    })) as {
      data: {
        jobName: string
        description: string | null
        tags: string[]
        metadataRevision: string
      }
    }
    expect(patched.data).toMatchObject({
      jobName: 'Daily Usage Updated',
      description: null,
      tags: ['usage', 'ops'],
      metadataRevision: 'rev-2',
    })

    const jobsListAfterPatch = (await apiClient.get('/v1/observability/jobs', {
      params: { search: 'Daily Usage Updated' },
    })) as {
      data: {
        content: Array<{ jobId: string; jobName: string; tags: string[] }>
      }
    }
    expect(jobsListAfterPatch.data.content[0]).toMatchObject({
      jobId,
      jobName: 'Daily Usage Updated',
      tags: ['usage', 'ops'],
    })

    await expect(
      apiClient.patch(`/v1/observability/jobs/${jobId}`, {
        expectedMetadataRevision: 'rev-1',
        jobName: 'Stale Revision Attempt',
      }),
    ).rejects.toMatchObject({
      response: { status: 409 },
    })

    await expect(
      apiClient.patch(`/v1/observability/jobs/${jobId}`, {
        expectedMetadataRevision: 'rev-2',
        tags: ['dup', 'dup'],
      }),
    ).rejects.toMatchObject({
      response: {
        status: 422,
        data: {
          errors: [
            expect.objectContaining({ field: 'tags[1]', code: 'DUPLICATE' }),
          ],
        },
      },
    })

    await expect(
      apiClient.get(
        '/v1/observability/jobs/00000000-0000-4000-8000-000000000099',
      ),
    ).rejects.toMatchObject({
      response: { status: 404 },
    })

    resetMockMonitoringJobsStore()
    resetMockMonitoringInstancesStore()
    const detailAfterReset = (await apiClient.get(
      `/v1/observability/jobs/${jobId}`,
    )) as { data: { jobName: string; metadataRevision: string } }
    expect(detailAfterReset.data).toMatchObject({
      jobName: 'Daily Usage',
      metadataRevision: 'rev-1',
    })
  })

  it('selects only Jobs handlers when only jobs is enabled, leaving job-instances and auth unhandled by MSW', async () => {
    const jobId = '69f0b789-470a-417a-beef-27bf2e93df01'
    server.resetHandlers(...selectBrowserHandlers(['jobs']))

    try {
      const listRes = (await apiClient.get('/v1/observability/jobs', {
        params: { page: 0, size: 10 },
      })) as { data: { content: Array<{ jobId: string }> } }
      expect(listRes.data.content.length).toBeGreaterThan(0)

      const detailRes = (await apiClient.get(
        `/v1/observability/jobs/${jobId}`,
      )) as { data: { jobId: string; metadataRevision: string } }
      expect(detailRes.data.jobId).toBe(jobId)

      const patchRes = (await apiClient.patch(
        `/v1/observability/jobs/${jobId}`,
        {
          expectedMetadataRevision: detailRes.data.metadataRevision,
          jobName: 'Jobs Only Mocked',
        },
      )) as { data: { jobName: string } }
      expect(patchRes.data.jobName).toBe('Jobs Only Mocked')

      await expect(
        apiClient.get('/v1/observability/job-instances', {
          params: { jobId, page: 0, size: 10 },
        }),
      ).rejects.toThrow()
      await expect(
        apiClient.get('/v2/user-management/public/check-session', {
          params: { bearerToken: 'real-token' },
        }),
      ).rejects.toThrow()
    } finally {
      server.resetHandlers(...handlers)
    }
  })

  it('selects only Instances handlers when only instances is enabled, leaving jobs unhandled by MSW', async () => {
    server.resetHandlers(...selectBrowserHandlers(['instances']))

    try {
      const instancesRes = (await apiClient.get(
        '/v1/observability/job-instances',
        { params: { page: 0, size: 10 } },
      )) as { data: { content: Array<{ airflowRunId: string }> } }
      expect(instancesRes.data.content.length).toBeGreaterThan(0)

      await expect(
        apiClient.get('/v1/observability/jobs', {
          params: { page: 0, size: 10 },
        }),
      ).rejects.toThrow()
    } finally {
      server.resetHandlers(...handlers)
    }
  })

  it('selects both Jobs and Instances handlers together while keeping auth requests passthrough', async () => {
    const jobId = '69f0b789-470a-417a-beef-27bf2e93df01'
    server.resetHandlers(...selectBrowserHandlers(['jobs', 'instances']))

    try {
      const detailRes = (await apiClient.get(
        `/v1/observability/jobs/${jobId}`,
      )) as { data: { jobId: string } }
      expect(detailRes.data.jobId).toBe(jobId)

      const instancesRes = (await apiClient.get(
        '/v1/observability/job-instances',
        { params: { jobId, page: 0, size: 10 } },
      )) as { data: { content: Array<{ jobId: string }> } }
      expect(instancesRes.data.content.length).toBeGreaterThan(0)
      expect(
        instancesRes.data.content.every((item) => item.jobId === jobId),
      ).toBe(true)

      await expect(
        apiClient.post('/v2/user-management/public/login', {
          username: 'real-user',
          password: 'real-password',
        }),
      ).rejects.toThrow()
      await expect(
        apiClient.get('/v2/user-management/public/check-session', {
          params: { bearerToken: 'real-token' },
        }),
      ).rejects.toThrow()
    } finally {
      server.resetHandlers(...handlers)
    }
  })
})
