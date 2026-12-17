import type { FieldErrors, Resolver } from 'react-hook-form'
import { z } from 'zod'
import {
  parseIndonesianPhoneDigits,
  parsePositiveRoleId,
} from '../api/users.adapter'
import type { UserFormValues } from '../types/domain.type'

export const USER_FORM_FIELDS = [
  'username',
  'loginMethod',
  'roleId',
  'fullName',
  'email',
  'phone',
  'organization',
  'department',
  'position',
] as const

export type UserFormFieldName = (typeof USER_FORM_FIELDS)[number]

export interface UserFormValidationMessages {
  usernameRequired: string
  usernameInvalid: string
  loginMethodRequired: string
  roleRequired: string
  roleInvalid: string
  fullNameRequired: string
  fullNameInvalid: string
  emailRequired: string
  emailInvalid: string
  phoneRequired: string
  phoneInvalid: string
  organizationRequired: string
  organizationInvalid: string
  departmentRequired: string
  departmentInvalid: string
  positionRequired: string
  positionInvalid: string
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._@+-]{1,100}$/
const TEXT_FIELD_MAX_LENGTH = 255
const EMAIL_MAX_LENGTH = 254
const PICTOGRAPHIC_OR_JOINER_PATTERN =
  /[<>]|\u200D|\u20E3|\uFE0E|\uFE0F|\p{Extended_Pictographic}/u

export function hasDisallowedTextChars(value: string): boolean {
  if (PICTOGRAPHIC_OR_JOINER_PATTERN.test(value)) {
    return true
  }
  for (let index = 0; index < value.length;) {
    const code = value.codePointAt(index) ?? 0
    if (
      code < 0x20 ||
      (code >= 0x7f && code <= 0x9f) ||
      (code >= 0xd800 && code <= 0xdfff)
    ) {
      return true
    }
    index += code > 0xffff ? 2 : 1
  }
  return false
}

function isValidSafeText(value: string): boolean {
  return value.length <= TEXT_FIELD_MAX_LENGTH && !hasDisallowedTextChars(value)
}

function isValidPositiveRoleIdString(value: string): boolean {
  try {
    parsePositiveRoleId(value)
    return true
  } catch {
    return false
  }
}

function createRequiredTextSchema(
  requiredMessage: string,
  invalidMessage: string,
) {
  return z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, { message: requiredMessage })
    .refine((value) => isValidSafeText(value), { message: invalidMessage })
}

export function createUserFormSchema(
  messages: UserFormValidationMessages,
  mode: 'add' | 'edit' = 'add',
) {
  const isEditMode = mode === 'edit'

  return z.object({
    username: isEditMode
      ? z.string()
      : z
          .string()
          .transform((value) => value.trim())
          .refine((value) => value.length > 0, {
            message: messages.usernameRequired,
          })
          .refine(
            (value) =>
              !hasDisallowedTextChars(value) && USERNAME_PATTERN.test(value),
            {
              message: messages.usernameInvalid,
            },
          ),
    loginMethod: isEditMode
      ? z.string()
      : z
          .string()
          .transform((value) => value.trim())
          .refine((value) => value.length > 0, {
            message: messages.loginMethodRequired,
          })
          .refine((value) => value === 'LDAP' || value === 'LOCAL', {
            message: messages.loginMethodRequired,
          }),
    roleId: z
      .string()
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, {
        message: messages.roleRequired,
      })
      .refine((value) => isValidPositiveRoleIdString(value), {
        message: messages.roleInvalid,
      }),
    fullName: isEditMode
      ? z.string()
      : createRequiredTextSchema(
          messages.fullNameRequired,
          messages.fullNameInvalid,
        ),
    email: z
      .string()
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, {
        message: messages.emailRequired,
      })
      .refine(
        (value) =>
          value.length <= EMAIL_MAX_LENGTH &&
          !hasDisallowedTextChars(value) &&
          !/\s/.test(value) &&
          z.email().safeParse(value).success,
        {
          message: messages.emailInvalid,
        },
      ),
    phone: z
      .string()
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, {
        message: messages.phoneRequired,
      })
      .refine(
        (value) =>
          !hasDisallowedTextChars(value) &&
          parseIndonesianPhoneDigits(value) !== null,
        {
          message: messages.phoneInvalid,
        },
      ),
    organization: createRequiredTextSchema(
      messages.organizationRequired,
      messages.organizationInvalid,
    ),
    department: createRequiredTextSchema(
      messages.departmentRequired,
      messages.departmentInvalid,
    ),
    position: createRequiredTextSchema(
      messages.positionRequired,
      messages.positionInvalid,
    ),
  })
}

export function createUserFormResolver(
  messages: UserFormValidationMessages,
  mode: 'add' | 'edit' = 'add',
): Resolver<UserFormValues> {
  const schema = createUserFormSchema(messages, mode)

  return (values) => {
    const result = schema.safeParse(values)
    if (result.success) {
      return {
        values: result.data as UserFormValues,
        errors: {},
      }
    }

    const errors: FieldErrors<UserFormValues> = {}
    for (const issue of result.error.issues) {
      const fieldName = issue.path[0]
      if (
        typeof fieldName === 'string' &&
        (USER_FORM_FIELDS as readonly string[]).includes(fieldName)
      ) {
        const key = fieldName as UserFormFieldName
        errors[key] ??= {
          type: issue.code,
          message: issue.message,
        }
      }
    }

    return {
      values: {},
      errors,
    }
  }
}
