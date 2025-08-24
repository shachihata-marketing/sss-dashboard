/**
 * Shared UI Components Barrel Export
 */

// Layout Components
export { Header } from './layout/Header'
export { Sidebar } from './layout/Sidebar'
export { Footer } from './layout/Footer'
export { PageLayout } from './layout/PageLayout'
export { AdminLayout } from './layout/AdminLayout'
export { SiteLayout } from './layout/SiteLayout'

// Form Components
export { FormField } from './forms/FormField'
export { FormGroup } from './forms/FormGroup'
export { FormActions } from './forms/FormActions'
export { SearchForm } from './forms/SearchForm'
export { FilterForm } from './forms/FilterForm'

// Data Display Components
export { DataTable } from './data/DataTable'
export { EmptyState } from './data/EmptyState'
export { LoadingSpinner } from './data/LoadingSpinner'
export { StatusBadge } from './data/StatusBadge'
export { StatsCard } from './data/StatsCard'

// Navigation Components
export { Breadcrumbs } from './navigation/Breadcrumbs'
export { Pagination } from './navigation/Pagination'
export { TabNavigation } from './navigation/TabNavigation'

// Feedback Components
export { Toast } from './feedback/Toast'
export { Modal } from './feedback/Modal'
export { ConfirmDialog } from './feedback/ConfirmDialog'
export { ErrorBoundary } from './feedback/ErrorBoundary'

// Media Components
export { ImageUploader } from './media/ImageUploader'
export { FileUploader } from './media/FileUploader'
export { ImageGallery } from './media/ImageGallery'

// Utility Components
export { CopyToClipboard } from './utils/CopyToClipboard'
export { QRCodeGenerator } from './utils/QRCodeGenerator'
export { ColorPicker } from './utils/ColorPicker'

// Re-export shadcn/ui components
export * from '@/components/ui/button'
export * from '@/components/ui/input'
export * from '@/components/ui/label'
export * from '@/components/ui/card'
export * from '@/components/ui/tabs'
export * from '@/components/ui/alert'
export * from '@/components/ui/dialog'
export * from '@/components/ui/select'
export * from '@/components/ui/textarea'
export * from '@/components/ui/checkbox'
export * from '@/components/ui/radio-group'
export * from '@/components/ui/switch'
export * from '@/components/ui/slider'
export * from '@/components/ui/progress'
export * from '@/components/ui/skeleton'
export * from '@/components/ui/tooltip'