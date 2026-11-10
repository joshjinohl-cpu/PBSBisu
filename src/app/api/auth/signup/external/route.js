import { handleSignup } from "@/lib/authSignup";

export async function POST(req) {
  return handleSignup(req, "external");
}
