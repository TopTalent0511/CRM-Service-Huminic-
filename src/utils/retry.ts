import config from '../config/environment';
import logger from './logger';

export interface RetryOptions {
  maxAttempts?: number;
  delayMs?: number;
  backoffMultiplier?: number;
  retryCondition?: (error: any) => boolean;
}

export class RetryUtil {
  static async executeWithRetry<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const {
      maxAttempts = config.retry.maxAttempts,
      delayMs = config.retry.delayMs,
      backoffMultiplier = config.retry.backoffMultiplier,
      retryCondition = (error: any) => this.isRetryableError(error)
    } = options;

    let lastError: any;
    let currentDelay = delayMs;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        logger.debug(`Attempting operation (attempt ${attempt}/${maxAttempts})`);
        const result = await operation();
        
        if (attempt > 1) {
          logger.info(`Operation succeeded on attempt ${attempt}`);
        }
        
        return result;
      } catch (error) {
        lastError = error;
        
        logger.warn(`Operation failed on attempt ${attempt}/${maxAttempts}`, {
          error: error instanceof Error ? error.message : String(error),
          attempt,
          maxAttempts
        });

        // Check if we should retry
        if (attempt === maxAttempts || !retryCondition(error)) {
          logger.error(`Operation failed after ${attempt} attempts`, {
            error: error instanceof Error ? error.message : String(error),
            finalAttempt: attempt === maxAttempts
          });
          break;
        }

        // Wait before retrying
        if (attempt < maxAttempts) {
          logger.debug(`Waiting ${currentDelay}ms before retry`);
          await this.delay(currentDelay);
          currentDelay *= backoffMultiplier;
        }
      }
    }

    throw lastError;
  }

  private static isRetryableError(error: any): boolean {
    // Network errors
    if (error.code === 'ECONNRESET' || 
        error.code === 'ENOTFOUND' || 
        error.code === 'ECONNREFUSED' ||
        error.code === 'ETIMEDOUT') {
      return true;
    }

    // HTTP status codes that are retryable
    if (error.response?.status) {
      const status = error.response.status;
      return status >= 500 || status === 429; // Server errors or rate limiting
    }

    // Timeout errors
    if (error.message?.includes('timeout')) {
      return true;
    }

    return false;
  }

  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
