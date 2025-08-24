import { AppError, ErrorContext, InternalServerError } from './app-error';
import { Logger } from '../logger';

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    statusCode: number;
    details?: unknown;
    requestId?: string;
  };
}

export class ErrorHandler {
  private static logger = new Logger('ErrorHandler');

  /**
   * Handle errors in API routes
   */
  static handleApiError(error: unknown, context?: ErrorContext): {
    error: AppError;
    response: ErrorResponse;
  } {
    let appError: AppError;

    if (error instanceof AppError) {
      appError = error;
    } else if (error instanceof Error) {
      appError = new InternalServerError(error.message, context);
    } else {
      appError = new InternalServerError('Unknown error occurred', context);
    }

    // Log the error
    this.logger.error(appError, {
      ...context,
      action: 'api_error_handling',
    });

    // Create response
    const response: ErrorResponse = {
      success: false,
      error: {
        code: appError.code,
        message: appError.message,
        statusCode: appError.statusCode,
        requestId: context?.requestId,
        // Only include details in development
        ...(process.env.NODE_ENV === 'development' && {
          details: {
            stack: appError.stack,
            context: appError.context,
          },
        }),
      },
    };

    return { error: appError, response };
  }

  /**
   * Handle errors in client components
   */
  static handleClientError(error: unknown, context?: ErrorContext): void {
    let appError: AppError;

    if (error instanceof AppError) {
      appError = error;
    } else if (error instanceof Error) {
      appError = new InternalServerError(error.message, context);
    } else {
      appError = new InternalServerError('Unknown client error occurred', context);
    }

    // Log the error
    this.logger.error(appError, {
      ...context,
      action: 'client_error_handling',
    });

    // In production, you might want to send errors to an external service
    if (process.env.NODE_ENV === 'production') {
      // Send to error tracking service (e.g., Sentry, LogRocket)
      this.sendToErrorTracking(appError, context);
    }
  }

  /**
   * Check if error is operational (expected business logic error)
   */
  static isOperationalError(error: unknown): boolean {
    if (error instanceof AppError) {
      return error.isOperational;
    }
    return false;
  }

  /**
   * Extract user-safe error message
   */
  static getSafeErrorMessage(error: unknown): string {
    if (error instanceof AppError && error.isOperational) {
      return error.message;
    }

    // Don't expose internal error details to users
    return 'An unexpected error occurred. Please try again later.';
  }

  /**
   * Send error to external tracking service
   */
  private static sendToErrorTracking(error: AppError, context?: ErrorContext): void {
    // Implementation would depend on your error tracking service
    // Example: Sentry.captureException(error, { contexts: { custom: context } });
    console.error('Error tracking not implemented', { error, context });
  }
}

/**
 * Error boundary hook for React components
 */
export function useErrorHandler() {
  return {
    handleError: (error: unknown, context?: ErrorContext) => {
      ErrorHandler.handleClientError(error, context);
    },
    getSafeMessage: (error: unknown) => {
      return ErrorHandler.getSafeErrorMessage(error);
    },
    isOperational: (error: unknown) => {
      return ErrorHandler.isOperationalError(error);
    },
  };
}

/**
 * Async error wrapper for safe promise handling
 */
export function safeAsync<T>(
  promise: Promise<T>,
  context?: ErrorContext
): Promise<[T | null, AppError | null]> {
  return promise
    .then<[T, null]>((data: T) => [data, null])
    .catch<[null, AppError]>((error: unknown) => {
      const { error: appError } = ErrorHandler.handleApiError(error, context);
      return [null, appError];
    });
}