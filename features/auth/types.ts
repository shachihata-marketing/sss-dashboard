import { z } from 'zod'

/**
 * Authentication feature types
 */

export interface AuthUser {
  id: string
  email: string
  name: string
  role: 'user' | 'admin' | 'super_admin'
  organizationId?: string
  permissions: string[]
  emailVerified: boolean
  lastLoginAt?: Date
  createdAt: Date
}

export interface AuthSession {
  user: AuthUser
  accessToken: string
  refreshToken: string
  expiresAt: Date
}

export interface LoginCredentials {
  email: string
  password: string
  rememberMe?: boolean
}

export interface RegisterData {
  email: string
  password: string
  name: string
  organizationName?: string
}

export interface ResetPasswordData {
  email: string
}

export interface ChangePasswordData {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface UpdateProfileData {
  name?: string
  email?: string
  notifications?: {
    email: boolean
    push: boolean
    marketing: boolean
  }
}

// Validation schemas
export const LoginCredentialsSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
})

export const RegisterDataSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'Password must contain uppercase, lowercase, number, and special character'),
  name: z.string().min(1, 'Name is required').max(255, 'Name too long'),
  organizationName: z.string().max(255, 'Organization name too long').optional()
})

export const ResetPasswordDataSchema = z.object({
  email: z.string().email('Invalid email format')
})

export const ChangePasswordDataSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'Password must contain uppercase, lowercase, number, and special character'),
  confirmPassword: z.string().min(1, 'Password confirmation is required')
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
})

export const UpdateProfileDataSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name too long').optional(),
  email: z.string().email('Invalid email format').optional(),
  notifications: z.object({
    email: z.boolean(),
    push: z.boolean(),
    marketing: z.boolean()
  }).optional()
})

// Auth state types
export type AuthState = 
  | { status: 'loading'; user: null; session: null }
  | { status: 'authenticated'; user: AuthUser; session: AuthSession }
  | { status: 'unauthenticated'; user: null; session: null }
  | { status: 'error'; user: null; session: null; error: string }

export interface AuthContextType {
  state: AuthState
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => Promise<void>
  resetPassword: (data: ResetPasswordData) => Promise<void>
  changePassword: (data: ChangePasswordData) => Promise<void>
  updateProfile: (data: UpdateProfileData) => Promise<void>
  refreshSession: () => Promise<void>
  verifyEmail: (token: string) => Promise<void>
}