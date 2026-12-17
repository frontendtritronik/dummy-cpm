export const authFixtures = {
  loginChallenge: {
    data: {
      otpToken: 'synthetic-challenge-token',
      availableChannels: [
        { type: 'EMAIL' as const, value: 'muhammad@example.test' },
        { type: 'TELEGRAM' as const, value: 'synthetic-telegram-destination' },
      ],
    },
    message: 'Login challenge created.',
    meta: {},
  },
  loginChallengeWithoutEmail: {
    data: {
      otpToken: 'synthetic-no-email-challenge',
      availableChannels: [
        { type: 'TELEGRAM' as const, value: 'synthetic-telegram-destination' },
      ],
    },
    message: 'Login challenge created.',
    meta: {},
  },
  loginDirectSuccess: {
    data: {
      accessToken: 'synthetic-direct-access-token',
      refreshToken: 'synthetic-direct-refresh-token',
      username: 'direct.user',
      fullname: null,
      role: 'synthetic-role',
      token: 'synthetic-direct-session-token',
      features: ['SYNTHETIC_FEATURE'],
    },
    message: 'Successfully logged in',
    meta: { timestamp: '2026-11-25T00:00:00Z' },
  },
  sendAccepted: {
    message: 'Successfully sent OTP to Email',
    meta: { timestamp: '2026-11-19T00:00:00Z' },
  },
  invalidCredentials: {
    message: 'Invalid username or password',
  },
  invalidOtp: {
    message: 'Invalid OTP',
  },
  expiredChallenge: {
    message: 'OTP expired',
  },
  rateLimited: {
    message: 'Too many attempts',
  },
  unknownDelivery: {
    message: 'Request accepted',
    meta: {},
  },
  verifySuccess: {
    data: {
      accessToken: 'synthetic-access-token',
      token: 'ignored-synthetic-token',
      refreshToken: 'ignored-synthetic-refresh-token',
      username: 'demo.user',
      fullname: null,
      role: 'synthetic-role',
      features: ['SYNTHETIC_FEATURE'],
    },
    message: 'Successfully verified OTP',
    meta: { timestamp: '2026-11-19T00:00:01Z' },
  },
  checkSessionSuccess: {
    data: {
      refreshToken: null,
      features: ['SYNTHETIC_FEATURE'],
    },
    message: 'Session is valid',
    meta: { timestamp: '2026-11-23T00:00:00Z' },
  },
  checkSessionGatewaySuccess: {
    status: 200,
    data: {
      accessToken: 'synthetic-access-token',
      token: 'synthetic-access-token',
      features: ['READ_HOME', 'READ_PROFILE'],
      fullname: null,
      refreshToken: null,
      role: 'admin',
      username: 'synthetic.user',
    },
    message: null,
  },
  refreshSuccess: {
    data: {
      accessToken: 'synthetic-refreshed-access-token',
      refreshToken: 'synthetic-refreshed-token',
      features: ['SYNTHETIC_FEATURE', 'READ_PROFILE'],
    },
    message: 'Session refreshed',
    meta: { timestamp: '2026-11-23T00:00:01Z' },
  },
  refreshInvalid: {
    code: 401,
    detail: 'Refresh token is invalid',
  },
  profileSuccess: {
    data: {
      id: 'usr-1',
      username: 'aulia.rahman',
      fullName: 'Aulia Rahman',
      email: 'aulia.rahman@tritronik.com',
      role: 'Administrator',
    },
    message: 'Success get profile',
    meta: { timestamp: '2026-11-23T00:00:02Z' },
  },
  logoutSuccess: {
    data: null,
    message: 'Successfully logged out',
    meta: { timestamp: '2026-11-23T00:00:03Z' },
  },
}
