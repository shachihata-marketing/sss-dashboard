/**
 * Authentication Feature Barrel Export
 */

// Types
export type { AuthUser, AuthSession, LoginCredentials, RegisterData } from './types'

// Hooks
export { useAuth } from './hooks/useAuth'
export { useAuthSession } from './hooks/useAuthSession'

// Components
export { LoginForm } from './components/LoginForm'
export { RegisterForm } from './components/RegisterForm'
export { AuthGuard } from './components/AuthGuard'
export { LogoutButton } from './components/LogoutButton'

// Services
export { AuthService } from './services/auth.service'

// Utils
export { authUtils } from './utils/auth.utils'

// Constants
export { AUTH_ROUTES, AUTH_ERRORS } from './constants'