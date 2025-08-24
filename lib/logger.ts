export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

export interface LogContext {
  userId?: string;
  organizationId?: string;
  requestId?: string;
  action?: string;
  resource?: string;
  metadata?: Record<string, unknown>;
  timestamp?: Date;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  context: LogContext;
  error?: Error;
  timestamp: Date;
  source: string;
}

export interface LogTransport {
  log(entry: LogEntry): void | Promise<void>;
}

/**
 * Console transport for development
 */
export class ConsoleTransport implements LogTransport {
  log(entry: LogEntry): void {
    const levelNames = ['ERROR', 'WARN', 'INFO', 'DEBUG'];
    const levelName = levelNames[entry.level];
    
    const timestamp = entry.timestamp.toISOString();
    const prefix = `[${timestamp}] [${levelName}] [${entry.source}]`;
    
    const contextStr = Object.keys(entry.context).length > 0 
      ? JSON.stringify(entry.context, null, 2)
      : '';

    switch (entry.level) {
      case LogLevel.ERROR:
        console.error(prefix, entry.message, contextStr, entry.error);
        break;
      case LogLevel.WARN:
        console.warn(prefix, entry.message, contextStr);
        break;
      case LogLevel.INFO:
        console.info(prefix, entry.message, contextStr);
        break;
      case LogLevel.DEBUG:
        console.debug(prefix, entry.message, contextStr);
        break;
    }
  }
}

/**
 * Structured JSON transport for production
 */
export class JSONTransport implements LogTransport {
  log(entry: LogEntry): void {
    const logData = {
      timestamp: entry.timestamp.toISOString(),
      level: LogLevel[entry.level],
      source: entry.source,
      message: entry.message,
      context: entry.context,
      ...(entry.error && {
        error: {
          name: entry.error.name,
          message: entry.error.message,
          stack: entry.error.stack,
        },
      }),
    };

    console.log(JSON.stringify(logData));
  }
}

/**
 * External service transport (e.g., for sending logs to monitoring services)
 */
export class ExternalTransport implements LogTransport {
  constructor(private endpoint: string, private apiKey: string) {}

  async log(entry: LogEntry): Promise<void> {
    try {
      const payload = {
        timestamp: entry.timestamp.toISOString(),
        level: LogLevel[entry.level],
        source: entry.source,
        message: entry.message,
        context: entry.context,
        ...(entry.error && {
          error: {
            name: entry.error.name,
            message: entry.error.message,
            stack: entry.error.stack,
          },
        }),
      };

      await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      // Fallback to console if external service fails
      console.error('Failed to send log to external service:', error);
      new ConsoleTransport().log(entry);
    }
  }
}

/**
 * Main Logger class
 */
export class Logger {
  private static transports: LogTransport[] = [];
  private static currentLevel: LogLevel = LogLevel.INFO;

  constructor(private source: string) {}

  /**
   * Configure logger transports
   */
  static configure(options: {
    level?: LogLevel;
    transports?: LogTransport[];
  }) {
    if (options.level !== undefined) {
      this.currentLevel = options.level;
    }

    if (options.transports) {
      this.transports = options.transports;
    }

    // Default transport if none provided
    if (this.transports.length === 0) {
      const isDevelopment = process.env.NODE_ENV === 'development';
      this.transports = [
        isDevelopment ? new ConsoleTransport() : new JSONTransport()
      ];
    }
  }

  /**
   * Log an error
   */
  error(error: Error | string, context: LogContext = {}): void {
    this.log(LogLevel.ERROR, error, context);
  }

  /**
   * Log a warning
   */
  warn(message: string, context: LogContext = {}): void {
    this.log(LogLevel.WARN, message, context);
  }

  /**
   * Log an info message
   */
  info(message: string, context: LogContext = {}): void {
    this.log(LogLevel.INFO, message, context);
  }

  /**
   * Log a debug message
   */
  debug(message: string, context: LogContext = {}): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  /**
   * Core logging method
   */
  private log(level: LogLevel, messageOrError: string | Error, context: LogContext): void {
    // Skip if level is below current threshold
    if (level > Logger.currentLevel) {
      return;
    }

    const entry: LogEntry = {
      level,
      message: messageOrError instanceof Error ? messageOrError.message : messageOrError,
      context: {
        ...context,
        timestamp: new Date(),
      },
      error: messageOrError instanceof Error ? messageOrError : undefined,
      timestamp: new Date(),
      source: this.source,
    };

    // Send to all transports
    Logger.transports.forEach(transport => {
      try {
        transport.log(entry);
      } catch (error) {
        console.error('Logger transport failed:', error);
      }
    });
  }

  /**
   * Create child logger with additional context
   */
  child(additionalContext: LogContext): Logger {
    const childLogger = new Logger(this.source);
    
    // Override logging methods to include additional context
    const originalLog = childLogger.log.bind(childLogger);
    childLogger.log = (level: LogLevel, messageOrError: string | Error, context: LogContext) => {
      originalLog(level, messageOrError, { ...additionalContext, ...context });
    };

    return childLogger;
  }
}

// Initialize logger with default configuration
Logger.configure({
  level: process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO,
});

/**
 * Request ID middleware helper
 */
export function generateRequestId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

/**
 * Performance logging decorator
 */
export function logPerformance(action: string) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const logger = new Logger(target.constructor.name);
      const startTime = Date.now();
      const requestId = generateRequestId();

      logger.info(`Starting ${action}`, {
        action,
        requestId,
        metadata: { args: args.length },
      });

      try {
        const result = await method.apply(this, args);
        const duration = Date.now() - startTime;

        logger.info(`Completed ${action}`, {
          action,
          requestId,
          metadata: { duration, success: true },
        });

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;

        logger.error(error as Error, {
          action,
          requestId,
          metadata: { duration, success: false },
        });

        throw error;
      }
    };

    return descriptor;
  };
}