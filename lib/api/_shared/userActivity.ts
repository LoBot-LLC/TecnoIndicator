import { getCache, setCache } from "./cache";

/**
 * Tracks active users by public IP address within a time window.
 * This helps determine if there are any users browsing the platform.
 *
 * The system tracks unique IPs within a 5-minute window. If no users are
 * detected for this window, the system will auto-shutdown Kilo Gateway AI
 * models and Tinyfish web search until at least one IP is seen again.
 */
export interface UserActivityStatus {
  activeUsers: number;
  lastActive: string | null;
  totalTracked: number;
}

/**
 * Serialized record persisted in the shared cache (in-memory + optional Redis).
 * `ips` maps a public IP address to the epoch-ms timestamp it was last seen.
 */
interface UserActivityRecord {
  ips: Record<string, number>;
  totalTracked: number;
}

/** How long an IP stays "active" after its last heartbeat. */
const ACTIVITY_WINDOW_MS = 5 * 60 * 1000;

/**
 * In-memory cache for user activity tracking.
 * Uses the Redis-backed cache for persistence across serverless instances.
 */
class UserActivityTracker {
  private static instance: UserActivityTracker | null = null;
  private key = "user:activity";
  private ttlMs = ACTIVITY_WINDOW_MS;

  private constructor() {}

  public static getInstance(): UserActivityTracker {
    if (!UserActivityTracker.instance) {
      UserActivityTracker.instance = new UserActivityTracker();
    }
    return UserActivityTracker.instance;
  }

  /**
   * Register a user (public IP address) as active.
   * Upserts the IP with the current timestamp and prunes expired IPs.
   * @param ip The public IP address of the browsing user
   * @returns Current activity status
   */
  public async registerUser(ip: string): Promise<UserActivityStatus> {
    const record = await this.readRecord();
    const now = Date.now();
    const ips = this.prune(record.ips, now);
    const isNewIp = !(ip in ips);
    ips[ip] = now;

    const updated: UserActivityRecord = {
      ips,
      totalTracked: record.totalTracked + (isNewIp ? 1 : 0),
    };
    await this.writeRecord(updated);
    return this.toStatus(updated, now);
  }

  /**
   * Deregister a user (public IP address) - e.g. when a user leaves.
   * @param ip The public IP address
   * @returns Current activity status
   */
  public async deregisterUser(ip: string): Promise<UserActivityStatus> {
    const record = await this.readRecord();
    const now = Date.now();
    const ips = this.prune(record.ips, now);
    delete ips[ip];

    const updated: UserActivityRecord = { ips, totalTracked: record.totalTracked };
    await this.writeRecord(updated);
    return this.toStatus(updated, now);
  }

  /**
   * Check if there are any active users (at least one unexpired public IP).
   * @returns Boolean indicating if there are active users
   */
  public async hasActiveUsers(): Promise<boolean> {
    const record = await this.readRecord();
    return Object.keys(this.prune(record.ips, Date.now())).length > 0;
  }

  /**
   * Get current user activity status.
   * @returns UserActivityStatus object
   */
  public async getStatus(): Promise<UserActivityStatus> {
    return this.toStatus(await this.readRecord(), Date.now());
  }

  /** Drop IPs whose last heartbeat is older than the activity window. */
  private prune(ips: Record<string, number>, now: number): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [ip, lastSeen] of Object.entries(ips)) {
      if (now - lastSeen < this.ttlMs) {
        result[ip] = lastSeen;
      }
    }
    return result;
  }

  private toStatus(record: UserActivityRecord, now: number): UserActivityStatus {
    const lastSeenValues = Object.values(this.prune(record.ips, now));
    const activeUsers = lastSeenValues.length;
    const lastActiveMs = activeUsers > 0 ? Math.max(...lastSeenValues) : null;
    return {
      activeUsers,
      lastActive: lastActiveMs !== null ? new Date(lastActiveMs).toISOString() : null,
      totalTracked: record.totalTracked,
    };
  }

  private async readRecord(): Promise<UserActivityRecord> {
    const cached = await getCache<UserActivityRecord>(this.key, this.ttlMs);
    if (cached && typeof cached === "object" && cached.ips) {
      return cached;
    }
    return { ips: {}, totalTracked: 0 };
  }

  private async writeRecord(record: UserActivityRecord): Promise<void> {
    await setCache(this.key, record, this.ttlMs);
  }
}

// Export singleton instance
export const userActivityTracker = UserActivityTracker.getInstance();