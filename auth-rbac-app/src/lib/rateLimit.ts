/**
 * Simple in-memory rate limiter for API routes
 * For production, use Redis or a proper rate limiting service
 */

interface RateLimitStore {
  count: number;
  resetTime: number;
}

const store = new Map<string, RateLimitStore>();

export interface RateLimitOptions {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
}

export function rateLimit(identifier: string, options: RateLimitOptions): boolean {
  const now = Date.now();
  const key = identifier;

  // Clean up expired entries periodically
  if (Math.random() < 0.01) {
    // 1% chance to cleanup on each request
    for (const [k, v] of store.entries()) {
      if (v.resetTime < now) {
        store.delete(k);
      }
    }
  }

  let entry = store.get(key);

  // Create new entry or reset if expired
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 0,
      resetTime: now + options.windowMs,
    };
    store.set(key, entry);
  }

  // Increment count
  entry.count += 1;

  // Check if limit exceeded
  if (entry.count > options.maxRequests) {
    return false; // Rate limit exceeded
  }

  return true; // Within limit
}

/**
 * Get client identifier from request (IP address or user ID)
 */
export function getClientIdentifier(request: Request): string {
  // Try to get IP from headers (when behind proxy)
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip = forwarded?.split(',')[0]?.trim() || realIp || 'unknown';

  return ip;
}
