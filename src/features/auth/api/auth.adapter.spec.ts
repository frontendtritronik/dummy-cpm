import { describe, expect, it } from 'vitest'
import {
  authAdapter,
  maskOtpEmail,
  normalizeFeatureGrants,
  toCheckSessionModel,
  toGatewayLoginModel,
  toLoginChallengeModel,
  toLoginSessionModel,
  toRefreshedSessionModel,
} from './auth.adapter'
import type { UserDTO } from '../types/api.type'
import { authFixtures } from '../mocks/auth.fixtures'

describe('gateway auth adapters', () => {
  it.each([
    [undefined, undefined],
    ['', undefined],
    ['not-an-email', undefined],
    ['user@example.test', 'us******@example.test'],
    ['a@example.test', 'a******@example.test'],
    ['already***@example.test', 'already***@example.test'],
  ])('masks a usable EMAIL destination %s', (value, expected) => {
    expect(maskOtpEmail(value)).toBe(expected)
  })

  it('selects EMAIL even when another channel comes first', () => {
    const dto = authFixtures.loginChallenge
    expect(
      toLoginChallengeModel({
        ...dto,
        data: {
          ...dto.data,
          availableChannels: [...dto.data.availableChannels].reverse(),
        },
      }),
    ).toEqual({
      otpToken: dto.data.otpToken,
      maskedEmail: 'mu******@example.test',
    })
    expect(
      toLoginChallengeModel(authFixtures.loginChallengeWithoutEmail)
        .maskedEmail,
    ).toBeUndefined()
  })

  it('uses only the verified accessToken, refreshToken, featureGrants, and backend identity', () => {
    expect(toLoginSessionModel(authFixtures.verifySuccess)).toEqual({
      token: authFixtures.verifySuccess.data.accessToken,
      refreshToken: authFixtures.verifySuccess.data.refreshToken,
      featureGrants: ['SYNTHETIC_FEATURE'],
      user: { name: 'demo.user' },
      username: 'demo.user',
    })
    expect(
      toLoginSessionModel({
        ...authFixtures.verifySuccess,
        data: {
          accessToken: 'synthetic-access-token',
          refreshToken: 'synthetic-refresh-token',
          features: [' READ_USER ', 'READ_USER', ''],
          fullname: ' Backend Name ',
        },
      }),
    ).toEqual({
      token: 'synthetic-access-token',
      refreshToken: 'synthetic-refresh-token',
      featureGrants: ['READ_USER'],
      user: { name: 'Backend Name' },
      username: undefined,
    })
  })

  it('maps check-session and refresh envelopes while preserving null refreshToken', () => {
    expect(toCheckSessionModel(authFixtures.checkSessionSuccess)).toEqual({
      refreshToken: null,
      featureGrants: ['SYNTHETIC_FEATURE'],
    })
    expect(
      toCheckSessionModel({
        data: {
          refreshToken: 'next-refresh-token',
          features: ['READ_HOME', 'READ_HOME'],
        },
      }),
    ).toEqual({
      refreshToken: 'next-refresh-token',
      featureGrants: ['READ_HOME'],
    })
    expect(toRefreshedSessionModel(authFixtures.refreshSuccess)).toEqual({
      token: authFixtures.refreshSuccess.data.accessToken,
      refreshToken: authFixtures.refreshSuccess.data.refreshToken,
      featureGrants: ['SYNTHETIC_FEATURE', 'READ_PROFILE'],
    })
    expect(normalizeFeatureGrants(undefined)).toEqual([])
  })

  it('maps gateway login union DTO to challenge or direct session using toLoginSessionModel', () => {
    expect(toGatewayLoginModel(authFixtures.loginChallenge)).toEqual({
      kind: 'challenge',
      challenge: {
        otpToken: authFixtures.loginChallenge.data.otpToken,
        maskedEmail: 'mu******@example.test',
      },
    })

    expect(
      toGatewayLoginModel({
        ...authFixtures.loginChallenge,
        data: {
          otpToken: 'tok-multi-email',
          availableChannels: [
            { type: 'EMAIL', value: 'invalid-email' },
            { type: 'EMAIL', value: 'valid@example.test' },
          ],
        },
      }),
    ).toEqual({
      kind: 'challenge',
      challenge: {
        otpToken: 'tok-multi-email',
        maskedEmail: 'va******@example.test',
      },
    })

    expect(toGatewayLoginModel(authFixtures.loginDirectSuccess)).toEqual({
      kind: 'session',
      session: {
        token: authFixtures.loginDirectSuccess.data.accessToken,
        refreshToken: authFixtures.loginDirectSuccess.data.refreshToken,
        featureGrants: ['SYNTHETIC_FEATURE'],
        user: { name: 'direct.user' },
        username: 'direct.user',
      },
    })

    expect(
      toGatewayLoginModel({
        ...authFixtures.loginDirectSuccess,
        data: {
          ...authFixtures.loginDirectSuccess.data,
          fullname: ' Direct Full Name ',
        },
      }),
    ).toEqual({
      kind: 'session',
      session: {
        token: authFixtures.loginDirectSuccess.data.accessToken,
        refreshToken: authFixtures.loginDirectSuccess.data.refreshToken,
        featureGrants: ['SYNTHETIC_FEATURE'],
        user: { name: 'Direct Full Name' },
        username: 'direct.user',
      },
    })
  })
})

describe('auth.adapter', () => {
  it('maps UserDTO to clean User domain model', () => {
    const dto: UserDTO = {
      id: 'usr_123',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'admin',
    }

    const user = authAdapter(dto)

    expect(user).toEqual({
      id: 'usr_123',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'admin',
    })
  })

  describe('authAdapter for profile envelope and legacy DTO', () => {
    it('adapts backend UserProfileEnvelopeDTO with fullName, object role, and fallback username', () => {
      expect(
        authAdapter({
          data: {
            id: 42,
            fullName: 'Raka Pratama',
            username: 'raka.p',
            email: 'raka@tritronik.com',
            role: { name: 'Security Admin' },
          },
        }),
      ).toEqual({
        id: '42',
        name: 'Raka Pratama',
        username: 'raka.p',
        email: 'raka@tritronik.com',
        role: 'Security Admin',
      })

      expect(
        authAdapter({
          data: {
            userId: 'u-9',
            fullName: null,
            username: 'operator.satu',
            email: null,
            role: null,
          },
        }),
      ).toEqual({
        id: 'u-9',
        name: 'operator.satu',
        username: 'operator.satu',
        email: '',
        role: undefined,
      })
    })
  })
})
