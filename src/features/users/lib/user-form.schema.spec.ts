import { describe, expect, it } from 'vitest'
import {
  createUserFormResolver,
  type UserFormValidationMessages,
} from './user-form.schema'

const messages: UserFormValidationMessages = {
  usernameRequired: 'Please enter a username.',
  usernameInvalid: 'Please enter a valid username.',
  loginMethodRequired: 'Please select a login method.',
  roleRequired: 'Please select a role.',
  roleInvalid: 'Please select a valid role.',
  fullNameRequired: 'Please enter a full name.',
  fullNameInvalid: 'Please enter a valid full name.',
  emailRequired: 'Please enter an email address.',
  emailInvalid: 'Please input a valid email address.',
  phoneRequired: 'Please enter a phone number.',
  phoneInvalid: 'Please enter a valid phone number.',
  organizationRequired: 'Please enter an organization.',
  organizationInvalid: 'Please enter a valid organization name.',
  departmentRequired: 'Please enter a department.',
  departmentInvalid: 'Please enter a valid department name.',
  positionRequired: 'Please enter a position.',
  positionInvalid: 'Please enter a valid position.',
}

const validValues = {
  username: '  demo.local  ',
  loginMethod: 'LOCAL' as const,
  roleId: '1001',
  fullName: '  Demo User  ',
  email: '  demo.local@example.invalid  ',
  phone: ' 812-3456-789 ',
  organization: '  Example Org  ',
  department: '  Operations  ',
  position: '  Operator  ',
}

describe('user-form.schema', () => {
  it('treats empty and whitespace-only values across all nine fields as required errors with exact Issue #15 messages', async () => {
    const resolver = createUserFormResolver(messages)

    const result = await resolver(
      {
        username: '   ',
        loginMethod: '',
        roleId: '  ',
        fullName: '\t ',
        email: '  ',
        phone: ' ',
        organization: '   ',
        department: ' ',
        position: '   ',
      },
      undefined,
      { fields: {}, shouldUseNativeValidation: false },
    )

    expect(result.values).toEqual({})
    expect(result.errors.username?.message).toBe('Please enter a username.')
    expect(result.errors.loginMethod?.message).toBe(
      'Please select a login method.',
    )
    expect(result.errors.roleId?.message).toBe('Please select a role.')
    expect(result.errors.fullName?.message).toBe('Please enter a full name.')
    expect(result.errors.email?.message).toBe('Please enter an email address.')
    expect(result.errors.phone?.message).toBe('Please enter a phone number.')
    expect(result.errors.organization?.message).toBe(
      'Please enter an organization.',
    )
    expect(result.errors.department?.message).toBe('Please enter a department.')
    expect(result.errors.position?.message).toBe('Please enter a position.')
  })

  it('rejects emoji, control chars, invalid email, wrong phone, and unsafe role IDs with exact invalid messages', async () => {
    const resolver = createUserFormResolver(messages)

    const result = await resolver(
      {
        username: 'bad user 🔥',
        loginMethod: 'LOCAL',
        roleId: '9007199254740993',
        fullName: 'Demo 🔥',
        email: 'not-an-email',
        phone: '+18123456789',
        organization: 'Org \u0007',
        department: 'Dept <script>',
        position: 'Pos 🔥',
      },
      undefined,
      { fields: {}, shouldUseNativeValidation: false },
    )

    expect(result.errors.username?.message).toBe(
      'Please enter a valid username.',
    )
    expect(result.errors.roleId?.message).toBe('Please select a valid role.')
    expect(result.errors.fullName?.message).toBe(
      'Please enter a valid full name.',
    )
    expect(result.errors.email?.message).toBe(
      'Please input a valid email address.',
    )
    expect(result.errors.phone?.message).toBe(
      'Please enter a valid phone number.',
    )
    expect(result.errors.organization?.message).toBe(
      'Please enter a valid organization name.',
    )
    expect(result.errors.department?.message).toBe(
      'Please enter a valid department name.',
    )
    expect(result.errors.position?.message).toBe(
      'Please enter a valid position.',
    )
  })

  it('accepts valid LOCAL and LDAP values with trimmed fields and prefixed or local phone inputs', async () => {
    const resolver = createUserFormResolver(messages)

    const result = await resolver(validValues, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
    })

    expect(result.errors).toEqual({})
    expect(result.values).toEqual({
      username: 'demo.local',
      loginMethod: 'LOCAL',
      roleId: '1001',
      fullName: 'Demo User',
      email: 'demo.local@example.invalid',
      phone: '812-3456-789',
      organization: 'Example Org',
      department: 'Operations',
      position: 'Operator',
    })
  })

  it('validates only the 6 editable fields in edit mode so read-only legacy empty fullName/loginMethod do not block Save', async () => {
    const resolver = createUserFormResolver(messages, 'edit')

    const validEditResult = await resolver(
      {
        username: 'siti.contoh',
        loginMethod: '',
        roleId: '1005',
        fullName: '',
        email: 'siti@example.invalid',
        phone: '+62 812-0000-000',
        organization: 'Org Satu',
        department: 'Engineering',
        position: 'Analyst',
      },
      undefined,
      { fields: {}, shouldUseNativeValidation: false },
    )

    expect(validEditResult.errors).toEqual({})

    const invalidEditResult = await resolver(
      {
        username: 'siti.contoh',
        loginMethod: '',
        roleId: '',
        fullName: '',
        email: 'bad-email',
        phone: ' ',
        organization: '',
        department: '',
        position: '🔥',
      },
      undefined,
      { fields: {}, shouldUseNativeValidation: false },
    )

    expect(invalidEditResult.errors.username).toBeUndefined()
    expect(invalidEditResult.errors.loginMethod).toBeUndefined()
    expect(invalidEditResult.errors.fullName).toBeUndefined()
    expect(invalidEditResult.errors.roleId?.message).toBe(
      'Please select a role.',
    )
    expect(invalidEditResult.errors.email?.message).toBe(
      'Please input a valid email address.',
    )
    expect(invalidEditResult.errors.phone?.message).toBe(
      'Please enter a phone number.',
    )
    expect(invalidEditResult.errors.organization?.message).toBe(
      'Please enter an organization.',
    )
    expect(invalidEditResult.errors.department?.message).toBe(
      'Please enter a department.',
    )
    expect(invalidEditResult.errors.position?.message).toBe(
      'Please enter a valid position.',
    )
  })
})
