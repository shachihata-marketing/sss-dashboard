import { useState, useCallback, useMemo } from 'react'
import { z } from 'zod'
import { AppError, ValidationError } from '@/lib/errors/app-error'

export interface ValidationErrors {
  [key: string]: string[]
}

export interface FormValidationOptions<T> {
  schema?: z.ZodSchema<T>
  validateOnChange?: boolean
  validateOnBlur?: boolean
  debounceMs?: number
}

export interface UseFormValidationReturn<T = any> {
  errors: ValidationErrors
  isValid: boolean
  isValidating: boolean
  setError: (field: string, message: string) => void
  setErrors: (errors: ValidationErrors) => void
  clearError: (field: string) => void
  clearAllErrors: () => void
  hasError: (field: string) => boolean
  getError: (field: string) => string | undefined
  validateField: (field: keyof T, value: any) => Promise<boolean>
  validateForm: (data: T) => Promise<boolean>
  handleFieldChange: (field: keyof T, value: any) => void
  handleFieldBlur: (field: keyof T, value: any) => void
  addServerErrors: (serverErrors: ValidationError[] | AppError) => void
}

export function useFormValidation<T = any>({
  schema,
  validateOnChange = false,
  validateOnBlur = true,
  debounceMs = 300
}: FormValidationOptions<T> = {}): UseFormValidationReturn<T> {
  const [errors, setValidationErrors] = useState<ValidationErrors>({})
  const [isValidating, setIsValidating] = useState(false)
  const [debounceTimers, setDebounceTimers] = useState<Record<string, NodeJS.Timeout>>({})

  const isValid = useMemo(() => {
    return Object.keys(errors).length === 0 || 
           Object.values(errors).every(fieldErrors => fieldErrors.length === 0)
  }, [errors])

  const setError = useCallback((field: string, message: string) => {
    setValidationErrors(prev => ({
      ...prev,
      [field]: [message],
    }))
  }, [])

  const setErrors = useCallback((newErrors: ValidationErrors) => {
    setValidationErrors(newErrors)
  }, [])

  const clearError = useCallback((field: string) => {
    setValidationErrors(prev => {
      const newErrors = { ...prev }
      delete newErrors[field]
      return newErrors
    })
  }, [])

  const clearAllErrors = useCallback(() => {
    setValidationErrors({})
  }, [])

  const hasError = useCallback((field: string) => {
    return !!errors[field] && errors[field].length > 0
  }, [errors])

  const getError = useCallback((field: string) => {
    return errors[field]?.[0]
  }, [errors])

  const validateField = useCallback(async (field: keyof T, value: any): Promise<boolean> => {
    if (!schema) return true

    try {
      setIsValidating(true)
      
      // Create a partial schema for the specific field
      const fieldSchema = schema.pick({ [field]: true } as any)
      await fieldSchema.parseAsync({ [field]: value })
      
      clearError(field as string)
      return true
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldError = error.errors.find(err => err.path.includes(field as string))
        if (fieldError) {
          setError(field as string, fieldError.message)
        }
      }
      return false
    } finally {
      setIsValidating(false)
    }
  }, [schema, clearError, setError])

  const validateForm = useCallback(async (data: T): Promise<boolean> => {
    if (!schema) return true

    try {
      setIsValidating(true)
      await schema.parseAsync(data)
      clearAllErrors()
      return true
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: ValidationErrors = {}
        error.errors.forEach(err => {
          const field = err.path.join('.')
          if (!newErrors[field]) {
            newErrors[field] = []
          }
          newErrors[field].push(err.message)
        })
        setErrors(newErrors)
      }
      return false
    } finally {
      setIsValidating(false)
    }
  }, [schema, clearAllErrors, setErrors])

  const debouncedValidateField = useCallback((field: keyof T, value: any) => {
    const fieldStr = field as string
    
    // Clear existing timer
    if (debounceTimers[fieldStr]) {
      clearTimeout(debounceTimers[fieldStr])
    }

    // Set new timer
    const timer = setTimeout(() => {
      validateField(field, value)
      setDebounceTimers(prev => {
        const newTimers = { ...prev }
        delete newTimers[fieldStr]
        return newTimers
      })
    }, debounceMs)

    setDebounceTimers(prev => ({
      ...prev,
      [fieldStr]: timer
    }))
  }, [validateField, debounceMs, debounceTimers])

  const handleFieldChange = useCallback((field: keyof T, value: any) => {
    if (validateOnChange) {
      debouncedValidateField(field, value)
    }
  }, [validateOnChange, debouncedValidateField])

  const handleFieldBlur = useCallback((field: keyof T, value: any) => {
    if (validateOnBlur) {
      validateField(field, value)
    }
  }, [validateOnBlur, validateField])

  const addServerErrors = useCallback((serverErrors: ValidationError[] | AppError) => {
    if (serverErrors instanceof AppError) {
      if (serverErrors.code === 'VALIDATION_ERROR' && serverErrors.context?.metadata) {
        const validationErrors = serverErrors.context.metadata as ValidationErrors
        setErrors(validationErrors)
      } else {
        setError('_global', serverErrors.message)
      }
    } else {
      const newErrors: ValidationErrors = {}
      serverErrors.forEach(err => {
        if (!newErrors[err.field]) {
          newErrors[err.field] = []
        }
        newErrors[err.field].push(err.message)
      })
      setErrors(newErrors)
    }
  }, [setError, setErrors])

  // Cleanup timers on unmount
  const cleanup = useCallback(() => {
    Object.values(debounceTimers).forEach(timer => clearTimeout(timer))
  }, [debounceTimers])

  return {
    errors,
    isValid,
    isValidating,
    setError,
    setErrors,
    clearError,
    clearAllErrors,
    hasError,
    getError,
    validateField,
    validateForm,
    handleFieldChange,
    handleFieldBlur,
    addServerErrors
  }
}