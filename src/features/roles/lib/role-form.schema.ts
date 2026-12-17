import type { FieldErrors, Resolver } from 'react-hook-form'
import { z } from 'zod'
import type { RoleFormValues } from '../types/domain.type'

export const ROLE_NAME_MAX_LENGTH = 50
export const ROLE_DESCRIPTION_MAX_LENGTH = 255

export interface RoleFormValidationMessages {
  nameRequired: string
  nameInvalid: string
  descriptionRequired: string
  descriptionInvalid: string
  permissionsRequired: string
}

export function createRoleFormSchema(messages: RoleFormValidationMessages) {
  return z.object({
    name: z
      .string()
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, {
        message: messages.nameRequired,
      })
      .refine((value) => value.length <= ROLE_NAME_MAX_LENGTH, {
        message: messages.nameInvalid,
      }),
    description: z
      .string()
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, {
        message: messages.descriptionRequired,
      })
      .refine((value) => value.length <= ROLE_DESCRIPTION_MAX_LENGTH, {
        message: messages.descriptionInvalid,
      }),
    featuresId: z
      .array(z.number().int().positive())
      .refine((ids) => ids.length > 0, {
        message: messages.permissionsRequired,
      }),
  })
}

export function createRoleFormResolver(
  messages: RoleFormValidationMessages,
): Resolver<RoleFormValues> {
  const schema = createRoleFormSchema(messages)

  return async (values) => {
    const result = schema.safeParse(values)
    if (result.success) {
      return {
        values: result.data,
        errors: {},
      }
    }

    const errors: FieldErrors<RoleFormValues> = {}
    for (const issue of result.error.issues) {
      const fieldName = issue.path[0]
      if (
        (fieldName === 'name' ||
          fieldName === 'description' ||
          fieldName === 'featuresId') &&
        !errors[fieldName]
      ) {
        errors[fieldName] = {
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
