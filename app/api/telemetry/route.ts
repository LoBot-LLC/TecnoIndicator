import { track } from '@vercel/analytics/server';
import { reportValue } from 'flags';
import { userActivityTracker } from '../../../lib/api/_shared/userActivity';

/**
 * Server-side telemetry endpoint for tracking active users.
 *
 * This endpoint receives periodic heartbeat pings from the frontend
 * to track active users via their public IP address. If no users are
 * detected browsing the platform (0 public IPs), the system will
 * auto-shut down Kilo Gateway AI models and Tinyfish web search.
 *
 * The frontend should call this endpoint periodically (e.g., every 60 seconds)
 * to maintain accurate user activity tracking.
 *
 * The IP address is extracted from the request's x-forwarded-for header
 * or the connection remoteAddress.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request): Promise<Response> {
  // Extract the public IP address from the request
  // Vercel and other platforms use x-forwarded-for; fall back to remoteAddress
  const forwardedFor = request.headers.get('x-forwarded-for');
  const remoteAddr = request.headers.get('x-real-ip') || request.headers.get('remote-address');

  let ipAddress = remoteAddr;
  if (forwardedFor) {
    // Take the first IP from the chain (the original client IP)
    ipAddress = forwardedFor.split(',')[0].trim();
  }

  if (!ipAddress) {
    return Response.json(
      { error: "Cannot determine IP address", ok: false },
      { status: 400 }
    );
  }

  // Register this user's IP as active
  // The userActivityTracker will update the in-memory/Redis cache
  // with a 5-minute TTL
  try {
    const status = await userActivityTracker.registerUser(ipAddress);
    const hasActiveUsers = await userActivityTracker.hasActiveUsers();

    // Report analytics
    reportValue('tecnoindicator-active-users', hasActiveUsers ? 1 : 0);

    // Track a custom event for Web Analytics (only on Vercel; off-Vercel track() logs a warning)
    if (process.env.VERCEL) {
      await track('active_user', { endpoint: '/api/telemetry', hasActiveUsers }, { request });
    }

    return Response.json({
      ok: true,
      ipAddress,
      activeUsers: status.activeUsers ?? 0,
      totalTracked: status.totalTracked ?? 0,
      lastActive: status.lastActive,
      hasActiveUsers,
    });
  } catch (error) {
    console.error("Telemetry tracking failed:", error);
    return Response.json(
      { error: "Telemetry tracking temporarily unavailable", ok: false },
      { status: 500 }
    );
  }
}

export const POST = GET;
export const PUT = GET;
export const DELETE = GET;