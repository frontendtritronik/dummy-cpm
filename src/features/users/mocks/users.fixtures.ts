export const userFixtures = {
  filterOptions: {
    status: ['ACTIVE', 'INACTIVE', 'PENDING'],
    role: ['Administrator', 'Supervisor', 'Analyst', 'Read-Only Viewer'],
  },
  users: [
    {
      id: 'usr-sintetis-01',
      fullName: 'Budi Contoh',
      username: 'budi.contoh',
      email: 'budi.contoh@example.invalid',
      role: 'Supervisor',
      status: 'ACTIVE',
      loginMethod: 'LDAP',
      enabled: true,
      phone: '+628110000101',
      lastLoggedIn: '2026-11-24T02:42:00Z',
      organization: 'PT Cakra Mediasi',
      department: 'Operations',
      position: 'Field Supervisor',
      createdBy: 'system.seed',
      createdDate: '2026-10-31T03:30:50Z',
      lastUpdatedBy: 'admin.ops',
      lastUpdatedDate: '2026-11-20T04:15:00Z',
      pictFileName: null,
      pictUrl: null,
      roleId: '1001',
    },
    {
      id: 'usr-sintetis-02',
      fullName: null,
      username: 'siti.contoh',
      email: 'siti.contoh@example.invalid',
      role: 'Analyst',
      status: 'PENDING',
      loginMethod: 'LOCAL',
      enabled: true,
      phone: null,
      lastLoggedIn: null,
      organization: 'PT Cakra Mediasi',
      department: 'Data Analytics',
      position: 'Data Analyst',
      createdBy: 'admin.ops',
      createdDate: '2026-11-02T05:10:00Z',
      lastUpdatedBy: 'admin.ops',
      lastUpdatedDate: '2026-11-21T08:00:00Z',
      pictFileName: null,
      pictUrl: null,
      roleId: '1005',
    },
    {
      id: 'usr-sintetis-03',
      fullName: 'Agus Contoh',
      username: 'agus.contoh',
      email: 'agus.contoh@example.invalid',
      role: 'Read-Only Viewer',
      status: 'INACTIVE',
      loginMethod: 'LDAP',
      enabled: true,
      phone: '+628110000103',
      lastLoggedIn: '2026-11-18T09:20:00Z',
      organization: 'PT Cakra Mediasi',
      department: 'Compliance',
      position: 'Compliance Viewer',
      createdBy: 'system.seed',
      createdDate: '2026-11-05T07:00:00Z',
      lastUpdatedBy: 'admin.ops',
      lastUpdatedDate: '2026-11-22T10:30:00Z',
      pictFileName: null,
      pictUrl: null,
      roleId: '1003',
    },
    ...Array.from({ length: 9 }, (_, index) => {
      const seq = index + 4
      const padded = String(seq).padStart(2, '0')
      const roles = [
        'Administrator',
        'Supervisor',
        'Analyst',
        'Read-Only Viewer',
      ]
      const roleIds = ['1001', '1004', '1005', '1003']
      const statuses = ['ACTIVE', 'PENDING', 'INACTIVE']
      const idxMod = index % 4
      return {
        id: `usr-sintetis-${padded}`,
        fullName: `Pengguna Uji ${padded}`,
        username: `user.uji.${padded}`,
        email: `uji${padded}@example.invalid`,
        role: roles[idxMod],
        status: statuses[index % 3],
        loginMethod: index % 2 === 0 ? 'LOCAL' : 'LDAP',
        enabled: index % 3 !== 2,
        phone: index % 2 === 0 ? `+628120000${padded}0` : null,
        lastLoggedIn:
          index % 3 === 0
            ? null
            : `2026-11-${String(10 + index).padStart(2, '0')}T04:00:00Z`,
        organization: 'PT Cakra Mediasi',
        department: 'Engineering',
        position: 'System Operator',
        createdBy: 'admin.ops',
        createdDate: '2026-11-01T01:00:00Z',
        lastUpdatedBy: 'admin.ops',
        lastUpdatedDate: '2026-11-15T06:00:00Z',
        pictFileName: null,
        pictUrl: null,
        roleId: roleIds[idxMod],
      }
    }),
    {
      id: 'usr-1',
      fullName: 'Aulia Rahman',
      username: 'aulia.rahman',
      email: 'aulia.rahman@tritronik.com',
      role: 'Administrator',
      status: 'ACTIVE',
      loginMethod: 'LOCAL',
      enabled: true,
      phone: '+628110000001',
      lastLoggedIn: '2026-11-26T01:00:00Z',
      organization: 'PT Cakra Mediasi',
      department: 'Platform Administration',
      position: 'Administrator',
      createdBy: 'system.seed',
      createdDate: '2026-10-01T01:00:00Z',
      lastUpdatedBy: 'system.seed',
      lastUpdatedDate: '2026-11-26T01:00:00Z',
      pictFileName: null,
      pictUrl: null,
      roleId: '1001',
    },
  ],
  roleAccessCatalog: [
    {
      'Activity Management': [
        {
          featureId: 'f-act-1',
          featureName: 'View Activity Log',
          isGranted: true,
        },
        {
          featureId: 'f-act-2',
          featureName: 'Export Activity',
          isGranted: false,
        },
      ],
    },
    {
      Dashboard: [
        {
          featureId: 'f-dash-1',
          featureName: 'Read Dashboard',
          isGranted: true,
        },
        {
          featureId: 'f-dash-2',
          featureName: 'Read New Dashboard',
          isGranted: true,
        },
      ],
    },
    {
      'Feature Management': [
        { featureId: 'f-feat-1', featureName: 'Read Feature', isGranted: true },
        {
          featureId: 'f-feat-2',
          featureName: 'Update Feature',
          isGranted: false,
        },
      ],
    },
    {
      Profile: [
        { featureId: 'f-prof-1', featureName: 'Read Profile', isGranted: true },
        {
          featureId: 'f-prof-2',
          featureName: 'Update Profile',
          isGranted: true,
        },
      ],
    },
    {
      'Role Management': [
        { featureId: 'f-role-1', featureName: 'Read Role', isGranted: true },
        { featureId: 'f-role-2', featureName: 'Create Role', isGranted: false },
        { featureId: 'f-role-3', featureName: 'Update Role', isGranted: false },
      ],
    },
    {
      'User Management': [
        { featureId: 'f-user-1', featureName: 'Read User', isGranted: true },
        { featureId: 'f-user-2', featureName: 'Create User', isGranted: false },
        { featureId: 'f-user-3', featureName: 'Update User', isGranted: false },
        { featureId: 'f-user-4', featureName: 'Delete User', isGranted: false },
      ],
    },
  ] as Array<
    Record<
      string,
      Array<{ featureId: string; featureName: string; isGranted: boolean }>
    >
  >,
}
