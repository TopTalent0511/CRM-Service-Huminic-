import { RetryUtil } from '../../src/utils/retry';

describe('RetryUtil', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('executeWithRetry', () => {
    it('should execute operation successfully on first attempt', async () => {
      const mockOperation = jest.fn().mockResolvedValue('success');

      const result = await RetryUtil.executeWithRetry(mockOperation);

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(1);
    });

    it('should retry on retryable errors and eventually succeed', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce(new Error('ECONNRESET'))
        .mockRejectedValueOnce(new Error('ETIMEDOUT'))
        .mockResolvedValue('success');

      const result = await RetryUtil.executeWithRetry(mockOperation, {
        maxAttempts: 3,
        delayMs: 10 // Short delay for testing
      });

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(3);
    });

    it('should fail after max attempts', async () => {
      const mockOperation = jest.fn().mockRejectedValue(new Error('ECONNRESET'));

      await expect(RetryUtil.executeWithRetry(mockOperation, {
        maxAttempts: 2,
        delayMs: 10
      })).rejects.toThrow('ECONNRESET');

      expect(mockOperation).toHaveBeenCalledTimes(2);
    });

    it('should not retry on non-retryable errors', async () => {
      const mockOperation = jest.fn().mockRejectedValue(new Error('VALIDATION_ERROR'));

      await expect(RetryUtil.executeWithRetry(mockOperation)).rejects.toThrow('VALIDATION_ERROR');

      expect(mockOperation).toHaveBeenCalledTimes(1);
    });

    it('should use custom retry condition', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce(new Error('CUSTOM_ERROR'))
        .mockResolvedValue('success');

      const customRetryCondition = (error: any) => error.message === 'CUSTOM_ERROR';

      const result = await RetryUtil.executeWithRetry(mockOperation, {
        maxAttempts: 2,
        delayMs: 10,
        retryCondition: customRetryCondition
      });

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(2);
    });

    it('should respect backoff multiplier', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce(new Error('ECONNRESET'))
        .mockRejectedValueOnce(new Error('ECONNRESET'))
        .mockResolvedValue('success');

      const startTime = Date.now();
      
      await RetryUtil.executeWithRetry(mockOperation, {
        maxAttempts: 3,
        delayMs: 100,
        backoffMultiplier: 2
      });

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // Should have waited at least 100ms + 200ms = 300ms
      expect(totalTime).toBeGreaterThanOrEqual(300);
      expect(mockOperation).toHaveBeenCalledTimes(3);
    });

    it('should handle HTTP status codes correctly', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce({ response: { status: 500 } })
        .mockRejectedValueOnce({ response: { status: 429 } })
        .mockResolvedValue('success');

      const result = await RetryUtil.executeWithRetry(mockOperation, {
        maxAttempts: 3,
        delayMs: 10
      });

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(3);
    });

    it('should not retry on 4xx errors (except 429)', async () => {
      const mockOperation = jest.fn().mockRejectedValue({ response: { status: 400 } });

      await expect(RetryUtil.executeWithRetry(mockOperation)).rejects.toThrow();

      expect(mockOperation).toHaveBeenCalledTimes(1);
    });

    it('should handle timeout errors', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce(new Error('Request timeout'))
        .mockResolvedValue('success');

      const result = await RetryUtil.executeWithRetry(mockOperation, {
        maxAttempts: 2,
        delayMs: 10
      });

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(2);
    });
  });
});
