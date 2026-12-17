export type ExampleUserRole = 'Administrator' | 'Analyst' | 'Viewer'

export type ExampleLoginMethod = 'LDAP' | 'LOCAL'

export type ExampleUserStatus = 'ACTIVE' | 'PENDING'

export type ExampleSimulationMode = 'normal' | 'slow' | 'empty' | 'error'

export interface ExampleUserRecord {
  id: string
  fullName: string
  username: string
  role: ExampleUserRole
  loginMethod: ExampleLoginMethod
  email: string
  status: ExampleUserStatus
  lastLoginAt: string | null
}

export interface ExampleFilterValues {
  roles?: ExampleUserRole[]
  loginMethods?: ExampleLoginMethod[]
  activeOnly?: boolean
}

export interface ExampleListQueryParams {
  page: number
  pageSize: number
  q?: string
  sort?: string
  roles?: ExampleUserRole[]
  loginMethods?: ExampleLoginMethod[]
  activeOnly?: boolean
  date?: string
  dateFrom?: string
  dateTo?: string
  simulation?: ExampleSimulationMode
}

export interface ExampleListResult {
  items: ExampleUserRecord[]
  totalCount: number
  page: number
  pageSize: number
}
