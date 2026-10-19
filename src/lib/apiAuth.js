import "server-only";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/lib/jwtSecret";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export class ApiAuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = "ApiAuthError";
    this.status = status;
  }
}

/** Verify the app's custom JWT and resolve the user's current database role. */
export async function requireApiUser(request, allowedRoles) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    throw new ApiAuthError("Authentication required.");
  }

  let claims;
  try {
    claims = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
  } catch {
    throw new ApiAuthError("Invalid or expired session.");
  }
  if (claims.purpose) throw new ApiAuthError("A verification token cannot be used as a login session.");

  const userId = Number(claims.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new ApiAuthError("Invalid session.");
  }

  const { data: profile, error } = await getSupabaseAdmin()
    .from("users")
    .select("user_id, status, user_role_id, user_roles!inner(role_name)")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    console.error("API authorization lookup failed:", error.message);
    throw new ApiAuthError("Unable to verify account.", 500);
  }
  if (!profile) throw new ApiAuthError("Account not found.");

  const role = profile.user_roles?.role_name?.toLowerCase();
  if (!role) throw new ApiAuthError("Account role is missing.", 403);

  const status = profile.status?.toLowerCase();
  if (
    ["pending", "rejected", "inactive"].includes(status)
  ) {
    throw new ApiAuthError("Account is not active.", 403);
  }

  if (allowedRoles?.length && !allowedRoles.includes(role)) {
    throw new ApiAuthError("You do not have permission to perform this action.", 403);
  }

  return { userId, role, userRoleId: profile.user_role_id, profile };
}

export function apiAuthErrorResponse(error) {
  if (error instanceof ApiAuthError) {
    return Response.json({ message: error.message }, { status: error.status });
  }

  console.error("API authorization error:", error);
  return Response.json({ message: "Unable to verify account." }, { status: 500 });
}
