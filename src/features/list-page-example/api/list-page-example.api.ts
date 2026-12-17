import type {
  ExampleListQueryParams,
  ExampleListResult,
  ExampleLoginMethod,
  ExampleUserRecord,
  ExampleUserRole,
} from '../types/domain.type'

export const EXAMPLE_SORTABLE_FIELDS = [
  'fullName',
  'username',
  'role',
  'status',
  'lastLoginAt',
] as const

export const EXAMPLE_ROLE_OPTIONS: ReadonlyArray<{
  label: string
  value: ExampleUserRole
}> = [
  { label: 'Administrator', value: 'Administrator' },
  { label: 'Analyst', value: 'Analyst' },
  { label: 'Viewer', value: 'Viewer' },
]

export const EXAMPLE_LOGIN_METHOD_OPTIONS: ReadonlyArray<{
  label: string
  value: ExampleLoginMethod
}> = [
  { label: 'LDAP', value: 'LDAP' },
  { label: 'LOCAL', value: 'LOCAL' },
]

export const EXAMPLE_USER_RECORDS: readonly ExampleUserRecord[] = [
  {
    id: 'usr-001',
    fullName: 'Budi Santoso',
    username: 'budi.santoso',
    role: 'Administrator',
    loginMethod: 'LDAP',
    email: 'budi@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-16T09:42:00Z',
  },
  {
    id: 'usr-002',
    fullName: 'Siti Rahayu',
    username: 'siti.rahayu',
    role: 'Analyst',
    loginMethod: 'LOCAL',
    email: 'siti@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-003',
    fullName: 'Agus Wijaya',
    username: 'agus.wijaya',
    role: 'Viewer',
    loginMethod: 'LDAP',
    email: 'agus@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-004',
    fullName: 'Dewi Lestari',
    username: 'dewi.lestari',
    role: 'Analyst',
    loginMethod: 'LDAP',
    email: 'dewi@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-16T08:15:00Z',
  },
  {
    id: 'usr-005',
    fullName: 'Rizky Pratama',
    username: 'rizky.pratama',
    role: 'Viewer',
    loginMethod: 'LOCAL',
    email: 'rizky@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-15T16:30:00Z',
  },
  {
    id: 'usr-006',
    fullName: 'Putri Wulandari',
    username: 'putri.wulandari',
    role: 'Administrator',
    loginMethod: 'LDAP',
    email: 'putri@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-15T14:05:00Z',
  },
  {
    id: 'usr-007',
    fullName: 'Andi Saputra',
    username: 'andi.saputra',
    role: 'Analyst',
    loginMethod: 'LOCAL',
    email: 'andi@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-008',
    fullName: 'Rina Puspita',
    username: 'rina.puspita',
    role: 'Viewer',
    loginMethod: 'LDAP',
    email: 'rina@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-14T10:20:00Z',
  },
  {
    id: 'usr-009',
    fullName: 'Dimas Nugroho',
    username: 'dimas.nugroho',
    role: 'Analyst',
    loginMethod: 'LOCAL',
    email: 'dimas@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-13T11:45:00Z',
  },
  {
    id: 'usr-010',
    fullName: 'Ayu Permata',
    username: 'ayu.permata',
    role: 'Viewer',
    loginMethod: 'LDAP',
    email: 'ayu@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-011',
    fullName: 'Fajar Ramadhan',
    username: 'fajar.ramadhan',
    role: 'Administrator',
    loginMethod: 'LDAP',
    email: 'fajar@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-12T07:50:00Z',
  },
  {
    id: 'usr-012',
    fullName: 'Maya Kusuma',
    username: 'maya.kusuma',
    role: 'Analyst',
    loginMethod: 'LOCAL',
    email: 'maya@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-11T15:10:00Z',
  },
  {
    id: 'usr-013',
    fullName: 'Hendra Gunawan',
    username: 'hendra.gunawan',
    role: 'Viewer',
    loginMethod: 'LDAP',
    email: 'hendra@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-10T12:00:00Z',
  },
  {
    id: 'usr-014',
    fullName: 'Nadia Safitri',
    username: 'nadia.safitri',
    role: 'Analyst',
    loginMethod: 'LDAP',
    email: 'nadia@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-015',
    fullName: 'Bagus Setiawan',
    username: 'bagus.setiawan',
    role: 'Viewer',
    loginMethod: 'LOCAL',
    email: 'bagus@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-09T09:15:00Z',
  },
  {
    id: 'usr-016',
    fullName: 'Tania Maharani',
    username: 'tania.maharani',
    role: 'Administrator',
    loginMethod: 'LDAP',
    email: 'tania@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-08T18:20:00Z',
  },
  {
    id: 'usr-017',
    fullName: 'Ilham Akbar',
    username: 'ilham.akbar',
    role: 'Analyst',
    loginMethod: 'LOCAL',
    email: 'ilham@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-07T14:30:00Z',
  },
  {
    id: 'usr-018',
    fullName: 'Citra Anggraini',
    username: 'citra.anggraini',
    role: 'Viewer',
    loginMethod: 'LDAP',
    email: 'citra@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-019',
    fullName: 'Rama Aditya',
    username: 'rama.aditya',
    role: 'Analyst',
    loginMethod: 'LDAP',
    email: 'rama@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-06T11:05:00Z',
  },
  {
    id: 'usr-020',
    fullName: 'Larasati Dewi',
    username: 'larasati.dewi',
    role: 'Viewer',
    loginMethod: 'LOCAL',
    email: 'larasati@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-05T16:40:00Z',
  },
  {
    id: 'usr-021',
    fullName: 'Yoga Pratama',
    username: 'yoga.pratama',
    role: 'Administrator',
    loginMethod: 'LDAP',
    email: 'yoga@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-04T08:55:00Z',
  },
  {
    id: 'usr-022',
    fullName: 'Vina Oktaviani',
    username: 'vina.oktaviani',
    role: 'Analyst',
    loginMethod: 'LOCAL',
    email: 'vina@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-03T13:25:00Z',
  },
  {
    id: 'usr-023',
    fullName: 'Eko Prasetyo',
    username: 'eko.prasetyo',
    role: 'Viewer',
    loginMethod: 'LDAP',
    email: 'eko@example.com',
    status: 'PENDING',
    lastLoginAt: null,
  },
  {
    id: 'usr-024',
    fullName: 'Intan Permatasari',
    username: 'intan.permatasari',
    role: 'Analyst',
    loginMethod: 'LDAP',
    email: 'intan@example.com',
    status: 'ACTIVE',
    lastLoginAt: '2026-11-02T10:10:00Z',
  },
]

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function compareField(
  left: ExampleUserRecord,
  right: ExampleUserRecord,
  field: string,
): number {
  if (field === 'lastLoginAt') {
    const a = left.lastLoginAt ?? ''
    const b = right.lastLoginAt ?? ''
    return a.localeCompare(b)
  }
  const a = String(left[field as keyof ExampleUserRecord] ?? '')
  const b = String(right[field as keyof ExampleUserRecord] ?? '')
  return a.localeCompare(b)
}

/**
 * Queries the local synthetic dataset without sending any HTTP request.
 */
function matchesExampleDateRange(
  lastLoginAt: string | null | undefined,
  params: Pick<ExampleListQueryParams, 'date' | 'dateFrom' | 'dateTo'>,
): boolean {
  if (!params.date && !params.dateFrom && !params.dateTo) {
    return true
  }
  if (!lastLoginAt) {
    return false
  }
  const recordDate = lastLoginAt.slice(0, 10)
  if (params.date && recordDate !== params.date) return false
  if (params.dateFrom && recordDate < params.dateFrom) return false
  if (params.dateTo && recordDate > params.dateTo) return false
  return true
}

function matchesExampleUserRecord(
  record: ExampleUserRecord,
  params: ExampleListQueryParams,
  normalizedQuery: string,
): boolean {
  if (normalizedQuery) {
    const haystack =
      `${record.fullName} ${record.username} ${record.email}`.toLowerCase()
    if (!haystack.includes(normalizedQuery)) return false
  }
  if (params.roles?.length && !params.roles.includes(record.role)) {
    return false
  }
  if (
    params.loginMethods?.length &&
    !params.loginMethods.includes(record.loginMethod)
  ) {
    return false
  }
  if (params.activeOnly && record.status !== 'ACTIVE') {
    return false
  }
  return matchesExampleDateRange(record.lastLoginAt, params)
}

export async function fetchExampleUsers(
  params: ExampleListQueryParams,
  options?: { signal?: AbortSignal; delayMs?: number },
): Promise<ExampleListResult> {
  const delayMs = options?.delayMs ?? (params.simulation === 'slow' ? 600 : 120)
  await waitWithSignal(delayMs, options?.signal)

  if (params.simulation === 'error') {
    throw new Error('Simulated error while loading synthetic user records.')
  }

  if (params.simulation === 'empty') {
    return {
      items: [],
      totalCount: 0,
      page: params.page,
      pageSize: params.pageSize,
    }
  }

  const normalizedQuery = params.q?.trim().toLowerCase() ?? ''
  let filtered = EXAMPLE_USER_RECORDS.filter((record) =>
    matchesExampleUserRecord(record, params, normalizedQuery),
  )

  if (params.sort) {
    const separator = params.sort.lastIndexOf(':')
    const field = separator > 0 ? params.sort.slice(0, separator) : ''
    const direction = separator > 0 ? params.sort.slice(separator + 1) : ''
    if (field && (direction === 'asc' || direction === 'desc')) {
      filtered = [...filtered].sort((a, b) => {
        const result = compareField(a, b, field)
        return direction === 'desc' ? -result : result
      })
    }
  }

  const startIndex = Math.max(0, (params.page - 1) * params.pageSize)
  const items = filtered.slice(startIndex, startIndex + params.pageSize)

  return {
    items,
    totalCount: filtered.length,
    page: params.page,
    pageSize: params.pageSize,
  }
}
