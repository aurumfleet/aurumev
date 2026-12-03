import { NextResponse } from "next/server";
import { z } from "zod";
import { OtpServiceError, verifyEmailOtp } from "@/lib/otp-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const verifyOtpSchema = z.object({
  email: z.string().trim().min(5).max(254),
  otp: z.union([z.string(), z.number()]).transform((val) => String(val).trim()),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or OTP." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const result = await verifyEmailOtp({
      email: parsed.data.email,
      otp: parsed.data.otp,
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
      { error: "Unable to verify OTP right now." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
}
