import { getCache, setCache } from "./cache";

/**
 * Tracks active users by public IP address within a time window.
 * This helps determine if there are any users browsing the platform.
 *
 * The system tracks IPs within a 5-minute window. If no users are detected
 * for this window, the system will auto-shutdown Kilo Gateway AI models
 * and Tinyfish web search.
 */
export interface UserActivityStatus {
  activeUsers: number;
  lastActive: string | null;
  totalTracked: number;
}

/**
 * In-memory cache for user activity tracking.
 * Uses Redis-backed cache for persistence across instances.
 */
class UserActivityTracker {
  private static instance: UserActivityTracker | null = null;
  private key = "user:activity";
  private ttlMs = 5 * 60 * 1000; // 5 minutes

  private constructor() {}

  public static getInstance(): UserActivityTracker {
    if (!UserActivityTracker.instance) {
      UserActivityTracker.instance = new UserActivityTracker();
    }
    return UserActivityTracker.instance;
  }

  /**
   * Register a user (IP address) as active.
   * @param _ip The public IP address (kept for future per-IP tracking)
   * @returns Current activity status
   */
  public async registerUser(_ip: string): Promise<UserActivityStatus> {
    const cache = await this.getCachedStatus();

    const updatedCache: UserActivityStatus = {
      activeUsers: (cache?.activeUsers ?? 0) + 1,
      lastActive: new Date().toISOString(),
      totalTracked: (cache?.totalTracked ?? 0) + 1,
    };

    await this.setCachedStatus(updatedCache);
    return updatedCache;
  }

  /**
   * Deregister a user (IP address) - called when user activity times out.
   * @param _ip The public IP address
   * @returns Current activity status
   */
  public async deregisterUser(_ip: string): Promise<UserActivityStatus> {
    const cache = await this.getCachedStatus();

    const updatedActiveUsers = Math.max(0, (cache?.activeUsers ?? 0) - 1);
    const updatedCache: UserActivityStatus = {
      activeUsers: updatedActiveUsers,
      lastActive: updatedActiveUsers > 0 ? (cache?.lastActive ?? null) : null,
      totalTracked: (cache?.totalTracked ?? 0) + 1,
    };

    await this.setCachedStatus(updatedCache);
    return updatedCache;
  }

  /**
   * Check if there are any active users.
   * @returns Boolean indicating if there are active users
   */
  public async hasActiveUsers(): Promise<boolean> {
    const cache = await this.getCachedStatus();
    return !!cache && cache.activeUsers > 0;
  }

  /**
   * Get current user activity status.
   * @returns UserActivityStatus object
   */
  public async getStatus(): Promise<UserActivityStatus> {
    const cached = await this.getCachedStatus();
    return cached ?? { activeUsers: 0, lastActive: null, totalTracked: 0 };
  }

  // Private methods for cache management
  private async getCachedStatus(): Promise<UserActivityStatus | null> {
    return getCache<UserActivityStatus>(this.key, this.ttlMs);
  }

  private async setCachedStatus(status: UserActivityStatus): Promise<void> {
    await setCache(this.key, status, this.ttlMs);
  }
}

// Export singleton instance
export const userActivityTracker = UserActivityTracker.getInstance();