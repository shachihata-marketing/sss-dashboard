/**
 * Type utilities for enhanced development experience
 */

// Form handling types
export interface FormState<T> {
  readonly values: T;
  readonly errors: Record<keyof T, string | undefined>;
  readonly touched: Record<keyof T, boolean>;
  readonly isSubmitting: boolean;
  readonly isValid: boolean;
}

export interface FormActions<T> {
  readonly setValue: <K extends keyof T>(field: K, value: T[K]) => void;
  readonly setError: <K extends keyof T>(field: K, error: string) => void;
  readonly setTouched: <K extends keyof T>(field: K, touched: boolean) => void;
  readonly clearErrors: () => void;
  readonly reset: (values?: Partial<T>) => void;
  readonly submit: () => Promise<void>;
}

// Component prop types
export interface ComponentWithChildren {
  readonly children: React.ReactNode;
}

export interface ComponentWithClassName {
  readonly className?: string;
}

export interface ComponentWithTestId {
  readonly 'data-testid'?: string;
}

export type BaseComponentProps = ComponentWithChildren & ComponentWithClassName & ComponentWithTestId;

// Loading and error states
export type AsyncState<T> = 
  | { readonly status: 'idle'; readonly data?: never; readonly error?: never }
  | { readonly status: 'loading'; readonly data?: never; readonly error?: never }
  | { readonly status: 'success'; readonly data: T; readonly error?: never }
  | { readonly status: 'error'; readonly data?: never; readonly error: string };

export interface LoadingProps {
  readonly isLoading: boolean;
  readonly loadingText?: string;
}

export interface ErrorProps {
  readonly error?: string | null;
  readonly onRetry?: () => void;
}

// Table and list types
export interface ColumnDefinition<T> {
  readonly key: keyof T | string;
  readonly title: string;
  readonly width?: string | number;
  readonly sortable?: boolean;
  readonly render?: (value: unknown, item: T, index: number) => React.ReactNode;
}

export interface TableProps<T> {
  readonly data: readonly T[];
  readonly columns: readonly ColumnDefinition<T>[];
  readonly loading?: boolean;
  readonly error?: string;
  readonly emptyText?: string;
  readonly onSort?: (field: keyof T, direction: 'asc' | 'desc') => void;
  readonly onRowClick?: (item: T, index: number) => void;
}

// Modal and dialog types
export interface ModalProps extends BaseComponentProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly title?: string;
  readonly size?: 'sm' | 'md' | 'lg' | 'xl';
  readonly closeOnOverlayClick?: boolean;
  readonly closeOnEscape?: boolean;
}

export interface ConfirmDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
  readonly title: string;
  readonly message: string;
  readonly confirmText?: string;
  readonly cancelText?: string;
  readonly variant?: 'danger' | 'warning' | 'info';
}

// Hook return types
export interface UseAsyncReturn<T> {
  readonly data: T | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly execute: (...args: unknown[]) => Promise<T>;
  readonly reset: () => void;
}

export interface UseLocalStorageReturn<T> {
  readonly value: T;
  readonly setValue: (value: T | ((prev: T) => T)) => void;
  readonly removeValue: () => void;
}

export interface UseDebounceReturn<T> {
  readonly debouncedValue: T;
  readonly cancel: () => void;
  readonly flush: () => void;
}

// API service types
export interface ServiceConfig {
  readonly baseURL?: string;
  readonly timeout?: number;
  readonly retries?: number;
  readonly headers?: Record<string, string>;
}

export interface RequestConfig {
  readonly params?: Record<string, unknown>;
  readonly headers?: Record<string, string>;
  readonly timeout?: number;
  readonly signal?: AbortSignal;
}

// Event handling types
export type EventHandler<T = unknown> = (event: T) => void;
export type AsyncEventHandler<T = unknown> = (event: T) => Promise<void>;

export interface EventHandlers {
  readonly onClick?: EventHandler<React.MouseEvent>;
  readonly onDoubleClick?: EventHandler<React.MouseEvent>;
  readonly onMouseEnter?: EventHandler<React.MouseEvent>;
  readonly onMouseLeave?: EventHandler<React.MouseEvent>;
  readonly onFocus?: EventHandler<React.FocusEvent>;
  readonly onBlur?: EventHandler<React.FocusEvent>;
  readonly onKeyDown?: EventHandler<React.KeyboardEvent>;
  readonly onKeyUp?: EventHandler<React.KeyboardEvent>;
}

// Search and filter types
export interface SearchState {
  readonly query: string;
  readonly filters: Record<string, unknown>;
  readonly sort: {
    readonly field: string;
    readonly direction: 'asc' | 'desc';
  };
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
  };
}

export interface SearchActions {
  readonly setQuery: (query: string) => void;
  readonly setFilter: (key: string, value: unknown) => void;
  readonly removeFilter: (key: string) => void;
  readonly clearFilters: () => void;
  readonly setSort: (field: string, direction: 'asc' | 'desc') => void;
  readonly setPage: (page: number) => void;
  readonly setLimit: (limit: number) => void;
  readonly reset: () => void;
}

// Theme and styling types
export type ThemeColor = 
  | 'primary' 
  | 'secondary' 
  | 'success' 
  | 'danger' 
  | 'warning' 
  | 'info' 
  | 'light' 
  | 'dark';

export type ThemeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export type ThemeVariant = 'solid' | 'outline' | 'ghost' | 'link';

export interface ThemeProps {
  readonly color?: ThemeColor;
  readonly size?: ThemeSize;
  readonly variant?: ThemeVariant;
  readonly disabled?: boolean;
  readonly loading?: boolean;
}

// Notification types
export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface Notification {
  readonly id: string;
  readonly type: NotificationType;
  readonly title: string;
  readonly message?: string;
  readonly duration?: number;
  readonly persistent?: boolean;
  readonly actions?: readonly {
    readonly label: string;
    readonly action: () => void;
  }[];
}

export interface NotificationContextValue {
  readonly notifications: readonly Notification[];
  readonly addNotification: (notification: Omit<Notification, 'id'>) => void;
  readonly removeNotification: (id: string) => void;
  readonly clearNotifications: () => void;
}

// Permission and access control types
export type Permission = 
  | 'campaigns.read'
  | 'campaigns.write'
  | 'campaigns.delete'
  | 'campaigns.publish'
  | 'checkpoints.read'
  | 'checkpoints.write'
  | 'checkpoints.delete'
  | 'organizations.read'
  | 'organizations.write'
  | 'organizations.admin'
  | 'analytics.read'
  | 'media.upload';

export interface UserPermissions {
  readonly permissions: readonly Permission[];
  readonly hasPermission: (permission: Permission) => boolean;
  readonly hasAnyPermission: (permissions: readonly Permission[]) => boolean;
  readonly hasAllPermissions: (permissions: readonly Permission[]) => boolean;
}

// File and media types
export type FileType = 'image' | 'video' | 'audio' | 'document' | 'archive';

export interface FileMetadata {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly lastModified: number;
  readonly extension: string;
  readonly fileType: FileType;
}

export interface FileUploadProgress {
  readonly file: File;
  readonly progress: number;
  readonly status: 'pending' | 'uploading' | 'completed' | 'error';
  readonly error?: string;
  readonly url?: string;
}

// Analytics and metrics types
export interface MetricValue {
  readonly value: number;
  readonly change?: number;
  readonly changeType?: 'increase' | 'decrease' | 'neutral';
  readonly unit?: string;
  readonly format?: 'number' | 'percentage' | 'currency' | 'duration';
}

export interface ChartDataPoint {
  readonly label: string;
  readonly value: number;
  readonly color?: string;
  readonly metadata?: Record<string, unknown>;
}

export interface TimeSeriesPoint {
  readonly timestamp: Date;
  readonly value: number;
  readonly metadata?: Record<string, unknown>;
}

// Drag and drop types
export interface DragItem {
  readonly id: string;
  readonly type: string;
  readonly data: unknown;
}

export interface DropResult {
  readonly sourceIndex: number;
  readonly destinationIndex: number;
  readonly sourceId: string;
  readonly destinationId: string;
}

export interface DragHandlers {
  readonly onDragStart?: (item: DragItem) => void;
  readonly onDragEnd?: (result: DropResult) => void;
  readonly onDrop?: (item: DragItem, target: string) => void;
}

// Keyboard shortcuts
export interface KeyboardShortcut {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
  readonly metaKey?: boolean;
  readonly action: () => void;
  readonly description: string;
}

// Utility type for extracting array element type
export type ArrayElement<T> = T extends readonly (infer E)[] ? E : never;

// Utility type for making specific fields optional
export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

// Utility type for making specific fields required
export type RequiredBy<T, K extends keyof T> = T & Required<Pick<T, K>>;

// Utility type for deep partial
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

// Utility type for function parameters
export type Parameters<T> = T extends (...args: infer P) => unknown ? P : never;

// Utility type for function return type
export type ReturnType<T> = T extends (...args: unknown[]) => infer R ? R : unknown;