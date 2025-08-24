/**
 * Shared Hooks Barrel Export
 */

// API Hooks
export { useApi } from './api/useApi'
export { useMutation } from './api/useMutation'
export { useQuery } from './api/useQuery'
export { usePagination } from './api/usePagination'

// State Management Hooks
export { useLocalStorage } from './state/useLocalStorage'
export { useSessionStorage } from './state/useSessionStorage'
export { useDebounce } from './state/useDebounce'
export { useThrottle } from './state/useThrottle'

// UI Hooks
export { useModal } from './ui/useModal'
export { useToast } from './ui/useToast'
export { useClipboard } from './ui/useClipboard'
export { useKeyboardShortcuts } from './ui/useKeyboardShortcuts'

// Form Hooks
export { useFormValidation } from '@/hooks/useFormValidation'
export { useFormState } from './forms/useFormState'
export { useFormSubmission } from './forms/useFormSubmission'

// Media Hooks
export { useImageUpload } from '@/hooks/useImageUpload'
export { useFileUpload } from './media/useFileUpload'

// Performance Hooks
export { useIntersectionObserver } from './performance/useIntersectionObserver'
export { useVirtualList } from './performance/useVirtualList'
export { useMeasure } from './performance/useMeasure'

// Utility Hooks
export { useTimeout } from './utils/useTimeout'
export { useInterval } from './utils/useInterval'
export { useWindowSize } from './utils/useWindowSize'
export { useMediaQuery } from './utils/useMediaQuery'
export { useOnlineStatus } from './utils/useOnlineStatus'