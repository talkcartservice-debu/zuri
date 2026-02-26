class RateLimiter {
  constructor() {
    this.limits = new Map(); // userId -> { count, resetTime, isBlocked, blockUntil }
  }

  // Configuration for different events
  static LIMITS = {
    sendMessage: { maxRequests: 20, windowMs: 60000 }, // 20 messages per minute
    typingStart: { maxRequests: 10, windowMs: 10000 }, // 10 per 10 seconds
    typingStop: { maxRequests: 10, windowMs: 10000 },
    addReaction: { maxRequests: 30, windowMs: 60000 }, // 30 reactions per minute
    markAsRead: { maxRequests: 50, windowMs: 60000 }, // 50 reads per minute
    deleteMessage: { maxRequests: 10, windowMs: 60000 }, // 10 deletes per minute
  };

  static BLOCK_DURATIONS = {
    warn: 1000, // 1 second warning
    light: 5000, // 5 second block for light spam
    medium: 30000, // 30 second block for medium spam
    heavy: 300000, // 5 minute block for heavy spam
  };

  isAllowed(userId, eventType) {
    const config = RateLimiter.LIMITS[eventType];
    
    if (!config) {
      console.warn(`[RateLimiter] No limit configuration for event type: ${eventType}`);
      return { allowed: true };
    }

    const now = Date.now();
    let userLimit = this.limits.get(userId) || {};

    // Check if user is blocked
    if (userLimit.isBlocked && userLimit.blockUntil > now) {
      const remainingTime = Math.ceil((userLimit.blockUntil - now) / 1000);
      return {
        allowed: false,
        reason: 'Rate limit exceeded',
        remainingSeconds: remainingTime,
        spamLevel: userLimit.spamLevel || 'light'
      };
    }

    // Reset if window has passed
    if (userLimit.resetTime && userLimit.resetTime < now) {
      userLimit = {
        count: 0,
        resetTime: now + config.windowMs,
        spamCount: 0
      };
    }

    // Initialize if not exists
    if (!userLimit.resetTime) {
      userLimit = {
        count: 0,
        resetTime: now + config.windowMs,
        spamCount: 0
      };
    }

    userLimit.count++;

    // Check if limit exceeded
    if (userLimit.count > config.maxRequests) {
      userLimit.spamCount++;
      const spamLevel = this.getSpamLevel(userLimit.spamCount);
      const blockDuration = RateLimiter.BLOCK_DURATIONS[spamLevel];

      userLimit.isBlocked = true;
      userLimit.blockUntil = now + blockDuration;
      userLimit.spamLevel = spamLevel;

      console.warn(`[RateLimiter] User ${userId} rate limited for ${eventType}. Spam level: ${spamLevel}`);

      this.limits.set(userId, userLimit);

      return {
        allowed: false,
        reason: 'Rate limit exceeded',
        spamLevel,
        blockDuration
      };
    }

    this.limits.set(userId, userLimit);

    return { allowed: true };
  }

  getSpamLevel(spamCount) {
    if (spamCount === 1) return 'light';
    if (spamCount <= 3) return 'medium';
    return 'heavy';
  }

  getStatus(userId) {
    const userLimit = this.limits.get(userId);

    if (!userLimit) {
      return { status: 'clean' };
    }

    const now = Date.now();

    if (userLimit.isBlocked && userLimit.blockUntil > now) {
      return {
        status: 'blocked',
        remainingSeconds: Math.ceil((userLimit.blockUntil - now) / 1000),
        spamLevel: userLimit.spamLevel || 'light',
        spamCount: userLimit.spamCount
      };
    }

    return {
      status: 'ok',
      spamCount: userLimit.spamCount || 0
    };
  }

  reset(userId) {
    this.limits.delete(userId);
  }

  resetAll() {
    this.limits.clear();
  }

  // Clean up old entries periodically
  cleanup() {
    const now = Date.now();
    const toDelete = [];

    for (const [userId, userLimit] of this.limits.entries()) {
      // Delete if not blocked and window has passed
      if (!userLimit.isBlocked && userLimit.resetTime < now) {
        toDelete.push(userId);
      }
      // Delete if blocked and block period has ended
      else if (userLimit.isBlocked && userLimit.blockUntil < now) {
        toDelete.push(userId);
      }
    }

    toDelete.forEach(userId => this.limits.delete(userId));
    console.log(`[RateLimiter] Cleaned up ${toDelete.length} old limit entries`);
  }
}

// Run cleanup every 5 minutes
setInterval(() => {
  rateLimiter.cleanup();
}, 5 * 60 * 1000);

const rateLimiter = new RateLimiter();
export default rateLimiter;
