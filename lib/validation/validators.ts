import { z, ZodSchema, ZodError } from 'zod'
import { AppError, ValidationError } from '@/lib/errors/app-error'

/**
 * Enhanced validation utilities with custom validators and error handling
 */

// Custom validation result type
export interface ValidationResult<T = any> {
  success: boolean
  data?: T
  errors?: ValidationErrorDetail[]
}

export interface ValidationErrorDetail {
  field: string
  message: string
  code: string
  value?: any
}

/**
 * Enhanced validation function with better error handling
 */
export async function validateData<T>(
  schema: ZodSchema<T>,
  data: unknown,
  options: {
    throwOnError?: boolean
    stripUnknown?: boolean
    context?: string
  } = {}
): Promise<ValidationResult<T>> {
  const { throwOnError = false, stripUnknown = true, context = 'data' } = options

  try {
    // Configure parsing options
    const parseOptions = stripUnknown ? { strict: false } : { strict: true }
    
    const result = await schema.parseAsync(data, parseOptions)
    
    return {
      success: true,
      data: result
    }
  } catch (error) {
    if (error instanceof ZodError) {
      const errors: ValidationErrorDetail[] = error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message,
        code: err.code,
        value: err.path.reduce((obj, key) => obj?.[key], data as any)
      }))

      if (throwOnError) {
        throw new ValidationError(
          `${context} validation failed: ${errors.map(e => e.message).join(', ')}`,
          {
            metadata: { validationErrors: errors }
          }
        )
      }

      return {
        success: false,
        errors
      }
    }

    if (throwOnError) {
      throw new AppError(500, `Validation error: ${error}`, 'VALIDATION_ERROR')
    }

    return {
      success: false,
      errors: [{
        field: 'unknown',
        message: 'Unknown validation error',
        code: 'unknown'
      }]
    }
  }
}

/**
 * Validate multiple schemas with different data
 */
export async function validateMultiple(
  validations: Array<{
    schema: ZodSchema
    data: unknown
    name: string
  }>,
  options: { throwOnError?: boolean } = {}
): Promise<{ success: boolean; results: Record<string, ValidationResult> }> {
  const results: Record<string, ValidationResult> = {}
  let hasErrors = false

  for (const { schema, data, name } of validations) {
    const result = await validateData(schema, data, {
      throwOnError: false,
      context: name
    })
    
    results[name] = result
    
    if (!result.success) {
      hasErrors = true
    }
  }

  if (hasErrors && options.throwOnError) {
    const allErrors = Object.entries(results)
      .filter(([_, result]) => !result.success)
      .flatMap(([name, result]) => 
        result.errors?.map(err => `${name}.${err.field}: ${err.message}`) || []
      )
    
    throw new ValidationError(
      `Multiple validation errors: ${allErrors.join(', ')}`,
      { metadata: { validationResults: results } }
    )
  }

  return {
    success: !hasErrors,
    results
  }
}

/**
 * Custom Zod refinements and validators
 */

// Async validation for unique fields
export function createUniqueValidator<T>(
  checkFunction: (value: T) => Promise<boolean>,
  message: string = 'Value must be unique'
) {
  return z.any().refine(async (value: T) => {
    return await checkFunction(value)
  }, {
    message
  })
}

// Conditional validation based on other fields
export function createConditionalValidator<T>(
  condition: (data: T) => boolean,
  schema: ZodSchema
) {
  return z.any().superRefine((data, ctx) => {
    if (condition(data)) {
      const result = schema.safeParse(data)
      if (!result.success) {
        result.error.errors.forEach(error => {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: error.path,
            message: error.message
          })
        })
      }
    }
  })
}

// File validation helpers
export const FileValidators = {
  image: (maxSize: number = 10 * 1024 * 1024) => z.any().refine(
    (file) => {
      if (!(file instanceof File)) return false
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
      return allowedTypes.includes(file.type) && file.size <= maxSize
    },
    {
      message: `Must be a valid image file (JPEG, PNG, WebP, or GIF) under ${Math.round(maxSize / 1024 / 1024)}MB`
    }
  ),

  document: (maxSize: number = 50 * 1024 * 1024) => z.any().refine(
    (file) => {
      if (!(file instanceof File)) return false
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      return allowedTypes.includes(file.type) && file.size <= maxSize
    },
    {
      message: `Must be a valid document file (PDF, DOC, DOCX) under ${Math.round(maxSize / 1024 / 1024)}MB`
    }
  ),

  csv: (maxSize: number = 10 * 1024 * 1024) => z.any().refine(
    (file) => {
      if (!(file instanceof File)) return false
      return (file.type === 'text/csv' || file.name.endsWith('.csv')) && file.size <= maxSize
    },
    {
      message: `Must be a valid CSV file under ${Math.round(maxSize / 1024 / 1024)}MB`
    }
  )
}

// Date/time validation helpers
export const DateValidators = {
  futureDate: (message: string = 'Date must be in the future') => 
    z.string().datetime().refine(
      (date) => new Date(date) > new Date(),
      { message }
    ),

  pastDate: (message: string = 'Date must be in the past') => 
    z.string().datetime().refine(
      (date) => new Date(date) < new Date(),
      { message }
    ),

  dateRange: (startField: string, endField: string) => 
    z.object({
      [startField]: z.string().datetime(),
      [endField]: z.string().datetime()
    }).refine(
      (data) => new Date(data[startField]) < new Date(data[endField]),
      {
        message: `${startField} must be before ${endField}`,
        path: [endField]
      }
    ),

  businessHours: () => z.string().regex(
    /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
    'Time must be in HH:MM format'
  ).refine(
    (time) => {
      const [hours, minutes] = time.split(':').map(Number)
      return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59
    },
    { message: 'Invalid time format' }
  )
}

// String validation helpers
export const StringValidators = {
  strongPassword: () => z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or less')
    .regex(/^(?=.*[a-z])/, 'Password must contain at least one lowercase letter')
    .regex(/^(?=.*[A-Z])/, 'Password must contain at least one uppercase letter')
    .regex(/^(?=.*\\d)/, 'Password must contain at least one number')
    .regex(/^(?=.*[@$!%*?&])/, 'Password must contain at least one special character'),

  phoneNumber: () => z.string()
    .regex(/^\\+?[1-9]\\d{1,14}$/, 'Invalid phone number format'),

  creditCard: () => z.string()
    .regex(/^\\d{13,19}$/, 'Invalid credit card number')
    .refine(luhnCheck, 'Invalid credit card number'),

  ipAddress: () => z.string()
    .regex(/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/, 'Invalid IP address'),

  macAddress: () => z.string()
    .regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/, 'Invalid MAC address'),

  base64: () => z.string()
    .regex(/^[A-Za-z0-9+/]*={0,2}$/, 'Invalid base64 string'),

  hexColor: () => z.string()
    .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Invalid hex color'),

  semver: () => z.string()
    .regex(/^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-((?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\\+([0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*))?$/, 'Invalid semantic version')
}

// Number validation helpers
export const NumberValidators = {
  currency: (min: number = 0, max: number = 999999.99) => z.number()
    .min(min, `Amount must be at least ${min}`)
    .max(max, `Amount must be at most ${max}`)
    .refine(n => Number.isFinite(n) && n >= 0, 'Amount must be a valid positive number')
    .refine(n => (n * 100) % 1 === 0, 'Amount can have at most 2 decimal places'),

  percentage: () => z.number()
    .min(0, 'Percentage must be at least 0')
    .max(100, 'Percentage must be at most 100'),

  latitude: () => z.number()
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),

  longitude: () => z.number()
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),

  port: () => z.number().int()
    .min(1, 'Port must be at least 1')
    .max(65535, 'Port must be at most 65535')
}

// Array validation helpers
export const ArrayValidators = {
  uniqueItems: <T>(message: string = 'Array items must be unique') => 
    z.array(z.any()).refine(
      (arr: T[]) => new Set(arr).size === arr.length,
      { message }
    ),

  minMaxLength: <T>(min: number, max: number) => 
    z.array(z.any())
      .min(min, `Array must have at least ${min} items`)
      .max(max, `Array must have at most ${max} items`),

  nonEmptyItems: <T>() => 
    z.array(z.string().min(1, 'Items cannot be empty'))
}

// Luhn algorithm for credit card validation
function luhnCheck(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\\D/g, '').split('').map(Number)
  let sum = 0
  let isEven = false

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = digits[i]

    if (isEven) {
      digit *= 2
      if (digit > 9) {
        digit -= 9
      }
    }

    sum += digit
    isEven = !isEven
  }

  return sum % 10 === 0
}

/**
 * Schema composition helpers
 */
export function createPaginatedSchema<T>(itemSchema: ZodSchema<T>) {
  return z.object({
    data: z.array(itemSchema),
    pagination: z.object({
      page: z.number().int().positive(),
      limit: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
      hasNext: z.boolean(),
      hasPrev: z.boolean()
    })
  })
}

export function createTimestampedSchema<T>(baseSchema: ZodSchema<T>) {
  return baseSchema.extend({
    created_at: z.string().datetime(),
    updated_at: z.string().datetime().optional()
  })
}

export function createSoftDeleteSchema<T>(baseSchema: ZodSchema<T>) {
  return baseSchema.extend({
    deleted_at: z.string().datetime().nullable().optional(),
    is_deleted: z.boolean().default(false)
  })
}

/**
 * Validation middleware factory
 */
export function createValidationMiddleware<T>(
  schema: ZodSchema<T>,
  options: {
    source: 'body' | 'query' | 'params'
    stripUnknown?: boolean
    throwOnError?: boolean
  }
) {
  return async (data: unknown) => {
    return await validateData(schema, data, {
      stripUnknown: options.stripUnknown,
      throwOnError: options.throwOnError,
      context: options.source
    })
  }
}