import { NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp } from "@/lib/rate-limit";
import {
  generateAndSendEmailOtp,
  OTP_TYPES,
  OtpServiceError,
} from "@/lib/otp-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const generateOtpSchema = z.object({
  email: z.string().trim().min(5).max(254),
  type: z.enum(OTP_TYPES).optional().default("numeric"),
  organization: z.string().trim().min(1).max(80).optional(),
  subject: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = generateOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email address to receive an OTP." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const result = await generateAndSendEmailOtp({
      email: parsed.data.email,
      type: parsed.data.type,
      organization: parsed.data.organization,
      subject: parsed.data.subject,
      clientIp: getClientIp(request),
      hostHeader: request.headers.get("host"),
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof OtpServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      { error: "Unable to generate OTP right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
