export enum ErrorCode {
  // Validation Errors (400)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  SCHEMA_VIOLATION = 'SCHEMA_VIOLATION',
  
  // Authentication Errors (401)
  AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  EXPIRED_TOKEN = 'EXPIRED_TOKEN',
  MISSING_TOKEN = 'MISSING_TOKEN',
  
  // Authorization Errors (403)
  AUTHORIZATION_FAILED = 'AUTHORIZATION_FAILED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  ORGANIZATION_ACCESS_DENIED = 'ORGANIZATION_ACCESS_DENIED',
  
  // Not Found Errors (404)
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  CAMPAIGN_NOT_FOUND = 'CAMPAIGN_NOT_FOUND',
  ORGANIZATION_NOT_FOUND = 'ORGANIZATION_NOT_FOUND',
  CHECKPOINT_NOT_FOUND = 'CHECKPOINT_NOT_FOUND',
  
  // Business Logic Errors (422)
  BUSINESS_LOGIC_ERROR = 'BUSINESS_LOGIC_ERROR',
  INVALID_STATE_TRANSITION = 'INVALID_STATE_TRANSITION',
  CAMPAIGN_ALREADY_PUBLISHED = 'CAMPAIGN_ALREADY_PUBLISHED',
  COMPLETION_POLICY_VIOLATION = 'COMPLETION_POLICY_VIOLATION',
  
  // System Errors (500)
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  FILE_UPLOAD_ERROR = 'FILE_UPLOAD_ERROR',
  
  // Rate Limiting (429)
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
}

export interface ErrorContext {
  userId?: string;
  organizationId?: string;
  requestId?: string;
  resource?: string;
  action?: string;
  metadata?: Record<string, unknown>;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly context?: ErrorContext;
  public readonly isOperational: boolean;
  public readonly timestamp: Date;

  constructor(
    statusCode: number,
    message: string,
    code: ErrorCode,
    context?: ErrorContext,
    isOperational: boolean = true
  ) {
    super(message);
    
    this.statusCode = statusCode;
    this.code = code;
    this.context = context;
    this.isOperational = isOperational;
    this.timestamp = new Date();
    
    // Ensure the name of this error is the same as the class name
    this.name = this.constructor.name;
    
    // This clips the constructor invocation from the stack trace
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      statusCode: this.statusCode,
      code: this.code,
      context: this.context,
      timestamp: this.timestamp,
      stack: this.stack,
    };
  }
}

// Validation Errors (400)
export class ValidationError extends AppError {
  constructor(message: string, context?: ErrorContext) {
    super(400, message, ErrorCode.VALIDATION_ERROR, context);
  }
}

export class InvalidInputError extends AppError {
  constructor(message: string, context?: ErrorContext) {
    super(400, message, ErrorCode.INVALID_INPUT, context);
  }
}

export class SchemaViolationError extends AppError {
  constructor(message: string, context?: ErrorContext) {
    super(400, message, ErrorCode.SCHEMA_VIOLATION, context);
  }
}

// Authentication Errors (401)
export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication failed', context?: ErrorContext) {
    super(401, message, ErrorCode.AUTHENTICATION_FAILED, context);
  }
}

export class InvalidCredentialsError extends AppError {
  constructor(message: string = 'Invalid credentials', context?: ErrorContext) {
    super(401, message, ErrorCode.INVALID_CREDENTIALS, context);
  }
}

export class ExpiredTokenError extends AppError {
  constructor(message: string = 'Token has expired', context?: ErrorContext) {
    super(401, message, ErrorCode.EXPIRED_TOKEN, context);
  }
}

// Authorization Errors (403)
export class AuthorizationError extends AppError {
  constructor(message: string = 'Authorization failed', context?: ErrorContext) {
    super(403, message, ErrorCode.AUTHORIZATION_FAILED, context);
  }
}

export class InsufficientPermissionsError extends AppError {
  constructor(message: string = 'Insufficient permissions', context?: ErrorContext) {
    super(403, message, ErrorCode.INSUFFICIENT_PERMISSIONS, context);
  }
}

export class OrganizationAccessDeniedError extends AppError {
  constructor(message: string = 'Organization access denied', context?: ErrorContext) {
    super(403, message, ErrorCode.ORGANIZATION_ACCESS_DENIED, context);
  }
}

// Not Found Errors (404)
export class ResourceNotFoundError extends AppError {
  constructor(message: string = 'Resource not found', context?: ErrorContext) {
    super(404, message, ErrorCode.RESOURCE_NOT_FOUND, context);
  }
}

export class CampaignNotFoundError extends AppError {
  constructor(message: string = 'Campaign not found', context?: ErrorContext) {
    super(404, message, ErrorCode.CAMPAIGN_NOT_FOUND, context);
  }
}

export class OrganizationNotFoundError extends AppError {
  constructor(message: string = 'Organization not found', context?: ErrorContext) {
    super(404, message, ErrorCode.ORGANIZATION_NOT_FOUND, context);
  }
}

// Business Logic Errors (422)
export class BusinessLogicError extends AppError {
  constructor(message: string, context?: ErrorContext) {
    super(422, message, ErrorCode.BUSINESS_LOGIC_ERROR, context);
  }
}

export class InvalidStateTransitionError extends AppError {
  constructor(message: string, context?: ErrorContext) {
    super(422, message, ErrorCode.INVALID_STATE_TRANSITION, context);
  }
}

export class CampaignAlreadyPublishedError extends AppError {
  constructor(message: string = 'Campaign is already published', context?: ErrorContext) {
    super(422, message, ErrorCode.CAMPAIGN_ALREADY_PUBLISHED, context);
  }
}

// System Errors (500)
export class InternalServerError extends AppError {
  constructor(message: string = 'Internal server error', context?: ErrorContext) {
    super(500, message, ErrorCode.INTERNAL_SERVER_ERROR, context, false);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string = 'Database error', context?: ErrorContext) {
    super(500, message, ErrorCode.DATABASE_ERROR, context, false);
  }
}

export class ExternalServiceError extends AppError {
  constructor(message: string, context?: ErrorContext) {
    super(500, message, ErrorCode.EXTERNAL_SERVICE_ERROR, context, false);
  }
}

// Rate Limiting (429)
export class RateLimitExceededError extends AppError {
  constructor(message: string = 'Rate limit exceeded', context?: ErrorContext) {
    super(429, message, ErrorCode.RATE_LIMIT_EXCEEDED, context);
  }
}