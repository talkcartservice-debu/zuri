class RetryHandler {
  constructor(maxRetries = 3, initialDelay = 1000, maxDelay = 30000) {
    this.maxRetries = maxRetries;
    this.initialDelay = initialDelay;
    this.maxDelay = maxDelay;
  }

  async retry(fn, context = 'Operation') {
    let lastError;
    let delay = this.initialDelay;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        console.log(`[RetryHandler] ${context} - Attempt ${attempt}/${this.maxRetries}`);
        const result = await fn();
        if (attempt > 1) {
          console.log(`[RetryHandler] ${context} - Success after ${attempt - 1} retry(ies)`);
        }
        return { success: true, data: result, attempts: attempt };
      } catch (error) {
        lastError = error;
        console.warn(`[RetryHandler] ${context} - Attempt ${attempt} failed:`, error.message);

        if (attempt < this.maxRetries) {
          console.log(`[RetryHandler] ${context} - Retrying in ${delay}ms`);
          await new Promise(resolve => setTimeout(resolve, delay));
          delay = Math.min(delay * 2, this.maxDelay);
        }
      }
    }

    console.error(`[RetryHandler] ${context} - Failed after ${this.maxRetries} attempts`);
    return {
      success: false,
      error: lastError?.message || 'Operation failed',
      attempts: this.maxRetries
    };
  }

  isRetryableError(error) {
    if (!error) return false;

    const retryableStatuses = [408, 429, 500, 502, 503, 504];
    const retryableMessages = ['timeout', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'];

    if (error.response?.status && retryableStatuses.includes(error.response.status)) {
      return true;
    }

    if (error.message) {
      return retryableMessages.some(msg =>
        error.message.toLowerCase().includes(msg.toLowerCase())
      );
    }

    return error.code && retryableMessages.includes(error.code);
  }

  getErrorMessage(error) {
    if (!error) return 'An unexpected error occurred';

    if (error.response?.status === 401) {
      return 'Your session has expired. Please log in again.';
    }
    if (error.response?.status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (error.response?.status === 404) {
      return 'The requested resource was not found.';
    }
    if (error.response?.status === 429) {
      return 'Too many requests. Please wait a moment and try again.';
    }
    if (error.response?.status >= 500) {
      return 'Server error. Please try again later.';
    }
    if (error.message?.includes('timeout')) {
      return 'Request timeout. Please check your connection and try again.';
    }
    if (error.message?.includes('Network')) {
      return 'Network error. Please check your connection.';
    }

    return error.message || 'An error occurred. Please try again.';
  }
}

const retryHandler = new RetryHandler(3, 1000, 30000);
export default retryHandler;
