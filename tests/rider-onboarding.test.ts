import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../src/middleware";
import { query, resetDbForTests } from "../src/lib/db";
import { SESSION_COOKIE_NAME, signSessionToken } from "../src/lib/auth";
import { resetRateLimitsForTests } from "../src/lib/rate-limit";
import { POST as submitRiderApplication } from "../src/app/api/rider-applications/route";
import { POST as checkRiderStatus } from "../src/app/api/rider-application-status/route";
import { GET as listAdminApplications } from "../src/app/api/admin/rider-applications/route";
import { PATCH as reviewAdminApplication } from "../src/app/api/admin/rider-applications/[id]/route";
import { GET as downloadAdminDocument } from "../src/app/api/admin/rider-applications/[id]/documents/[type]/route";
import { POST as generateOtp } from "../src/app/api/otp/generate/route";
import { POST as verifyOtp } from "../src/app/api/otp/verify/route";

const TEST_SECRET = "aurum-test-secret-minimum-32-chars-long";
const VALID_PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
const VALID_PNG_BYTES = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

let tempStorageRoot = "";

beforeAll(async () => {
  process.env.VITEST = "true";
  process.env.DATABASE_URL = "pglite://memory";
  tempStorageRoot = fs.mkdtempSync(path.join(os.tmpdir(), "aurum-rider-docs-"));
  process.env.RIDER_DOCUMENTS_DIR = tempStorageRoot;
  await resetDbForTests();
  await query("SELECT 1");
});

beforeEach(() => {
  process.env.AUTH_SECRET = TEST_SECRET;
  process.env.RIDER_DOCUMENTS_DIR = tempStorageRoot;
  resetRateLimitsForTests();
});

afterAll(() => {
  if (tempStorageRoot && fs.existsSync(tempStorageRoot)) {
    fs.rmSync(tempStorageRoot, { recursive: true, force: true });
  }
});

describe("Rider Onboarding & Staff Review Suite", () => {
  it("enforces middleware isolation, public allowlists, and strict upload size limits", async () => {
    const onboardingPage = await middleware(
      new NextRequest("http://localhost:3000/rider-onboarding")
    );
    expect(onboardingPage.status).toBe(200);

    const statusPage = await middleware(
      new NextRequest("http://localhost:3000/rider-application-status")
    );
    expect(statusPage.status).toBe(200);

    const unauthAdmin = await middleware(
      new NextRequest("http://localhost:3000/admin/rider-applications")
    );
    expect(unauthAdmin.status).toBe(401);

    const customerToken = await signSessionToken({
      userId: "cust-1",
      roles: ["customer"],
    });
    const customerAdmin = await middleware(
      new NextRequest("http://localhost:3000/admin/rider-applications", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${customerToken}` },
      })
    );
    expect(customerAdmin.status).toBe(403);

    const staffToken = await signSessionToken({
      userId: "staff-1",
      roles: ["operations_manager"],
    });
    const staffAdmin = await middleware(
      new NextRequest("http://localhost:3000/admin/rider-applications", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${staffToken}` },
      })
    );
    expect(staffAdmin.status).toBe(200);

    // Normal JSON APIs keep strict 64 KB limit
    const largeLead = await middleware(
      new NextRequest("http://localhost:3000/api/leads", {
        method: "POST",
        headers: { "content-length": "1048576" },
      })
    );
    expect(largeLead.status).toBe(413);

    // Multipart upload on /api/rider-applications allows up to 16 MB and rejects >16 MB
    const validUploadSize = await middleware(
      new NextRequest("http://localhost:3000/api/rider-applications", {
        method: "POST",
        headers: { "content-length": "2097152" },
      })
    );
    expect(validUploadSize.status).toBe(200);

    const hugeUpload = await middleware(
      new NextRequest("http://localhost:3000/api/rider-applications", {
        method: "POST",
        headers: { "content-length": String(20 * 1024 * 1024) },
      })
    );
    expect(hugeUpload.status).toBe(413);

    const getOnboardingApi = await middleware(
      new NextRequest("http://localhost:3000/api/rider-applications")
    );
    expect(getOnboardingApi.status).toBe(401);
  });

  it("rejects invalid documents, missing consent, and forged file magic bytes", async () => {
    const missingDl = new FormData();
    missingDl.set("fullName", "Rahul Sharma");
    missingDl.set("phone", "+91 9876543210");
    missingDl.set("city", "Delhi");
    missingDl.set("consent", "true");
    const dlRes = await submitRiderApplication(
      new Request("http://localhost:3000/api/rider-applications", {
        method: "POST",
        body: missingDl,
      })
    );
    expect(dlRes.status).toBe(400);

    const forgedMagic = new FormData();
    forgedMagic.set("fullName", "Rahul Sharma");
    forgedMagic.set("phone", "+91 9876543210");
    forgedMagic.set("city", "Noida");
    forgedMagic.set("consent", "true");
    forgedMagic.set(
      "drivingLicence",
      new File(["<script>alert(1)</script>"], "dl.pdf", { type: "application/pdf" })
    );
    const magicRes = await submitRiderApplication(
      new Request("http://localhost:3000/api/rider-applications", {
        method: "POST",
        body: forgedMagic,
      })
    );
    expect(magicRes.status).toBe(400);

    const badPlan = new FormData();
    badPlan.set("fullName", "Rahul Sharma");
    badPlan.set("phone", "+91 9876543210");
    badPlan.set("city", "Noida");
    badPlan.set("rentalPlanId", "not-a-uuid");
    badPlan.set("consent", "true");
    badPlan.set(
      "drivingLicence",
      new File([VALID_PDF_BYTES], "dl.pdf", { type: "application/pdf" })
    );
    const badPlanRes = await submitRiderApplication(
      new Request("http://localhost:3000/api/rider-applications", {
        method: "POST",
        body: badPlan,
      })
    );
    expect(badPlanRes.status).toBe(400);
  });

  it("stores documents privately, hashes status credentials, enforces staff auth, and writes audit logs", async () => {
    const planRow = await query<{ id: string }>(
      "SELECT id FROM rental_plans WHERE is_active = TRUE LIMIT 1"
    );
    const planId = planRow.rows[0]?.id;
    expect(planId).toBeTruthy();

    const form = new FormData();
    form.set("fullName", "Aman Verma");
    form.set("phone", "+91 9811122233");
    form.set("email", "aman.verma@example.com");
    form.set("city", "Noida");
    form.set("deliveryPlatform", "Blinkit");
    if (planId) form.set("rentalPlanId", planId);
    form.set("consent", "true");
    form.set(
      "drivingLicence",
      new File([VALID_PDF_BYTES], "dl.pdf", { type: "application/pdf" })
    );
    form.set(
      "panCard",
      new File([VALID_PNG_BYTES], "pan.png", { type: "image/png" })
    );

    const submitRes = await submitRiderApplication(
      new Request("http://localhost:3000/api/rider-applications", {
        method: "POST",
        body: form,
      })
    );
    expect(submitRes.status).toBe(201);
    const created = (await submitRes.json()) as { reference: string; accessToken: string };
    expect(created.reference).toMatch(/^AR-[A-F0-9]{8}$/);
    expect(created.accessToken.length).toBeGreaterThanOrEqual(24);

    // Check DB record does NOT store raw token or public path
    const dbRow = await query<{
      id: string;
      access_token_hash: string;
      driving_licence_path: string;
    }>(
      "SELECT id, access_token_hash, driving_licence_path FROM rider_applications WHERE reference_code = $1",
      [created.reference]
    );
    const appId = dbRow.rows[0].id;
    expect(dbRow.rows[0].access_token_hash).not.toBe(created.accessToken);
    expect(dbRow.rows[0].driving_licence_path).toMatch(
      /^rider-applications\/[0-9a-f-]+\/drivingLicence\.pdf$/
    );

    // Bad status credential -> 404
    const wrongStatusRes = await checkRiderStatus(
      new Request("http://localhost:3000/api/rider-application-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: created.reference, token: "x".repeat(30) }),
      })
    );
    expect(wrongStatusRes.status).toBe(404);

    // Valid status lookup works and hides private fields
    const okStatusRes = await checkRiderStatus(
      new Request("http://localhost:3000/api/rider-application-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: created.reference, token: created.accessToken }),
      })
    );
    expect(okStatusRes.status).toBe(200);
    const statusJson = await okStatusRes.json();
    expect(statusJson.application.status).toBe("pending_review");
    expect(statusJson.application.review_note).toBeUndefined();

    // Non-staff / unauthenticated blocked from staff routes
    const unauthList = await listAdminApplications(
      new Request("http://localhost:3000/api/admin/rider-applications")
    );
    expect(unauthList.status).toBe(401);

    const customerToken = await signSessionToken({ userId: "cust-2", roles: ["customer"] });
    const custDocRes = await downloadAdminDocument(
      new Request(
        `http://localhost:3000/api/admin/rider-applications/${appId}/documents/drivingLicence`,
        { headers: { authorization: `Bearer ${customerToken}` } }
      ),
      { params: Promise.resolve({ id: appId, type: "drivingLicence" }) }
    );
    expect(custDocRes.status).toBe(403);

    // Authorized staff review & private document access
    const staffToken = await signSessionToken({
      userId: "staff-reviewer-1",
      email: "ops@aurumfleets.com",
      roles: ["operations_manager"],
    });

    const staffListRes = await listAdminApplications(
      new Request("http://localhost:3000/api/admin/rider-applications", {
        headers: { authorization: `Bearer ${staffToken}` },
      })
    );
    expect(staffListRes.status).toBe(200);
    const staffListJson = await staffListRes.json();
    expect(
      staffListJson.applications.some((a: { id: string }) => a.id === appId)
    ).toBe(true);

    const patchRes = await reviewAdminApplication(
      new Request(`http://localhost:3000/api/admin/rider-applications/${appId}`, {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${staffToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "needs_update",
          note: "Internal note: verify DL back side at hub",
        }),
      }),
      { params: Promise.resolve({ id: appId }) }
    );
    expect(patchRes.status).toBe(200);

    // Status lookup shows updated status while keeping internal staff note private
    const updatedStatusRes = await checkRiderStatus(
      new Request("http://localhost:3000/api/rider-application-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: created.reference, token: created.accessToken }),
      })
    );
    const updatedStatusJson = await updatedStatusRes.json();
    expect(updatedStatusJson.application.status).toBe("needs_update");
    expect(updatedStatusJson.application.review_note).toBeUndefined();

    // Staff document stream returns private headers & logs access
    const docRes = await downloadAdminDocument(
      new Request(
        `http://localhost:3000/api/admin/rider-applications/${appId}/documents/drivingLicence`,
        { headers: { authorization: `Bearer ${staffToken}` } }
      ),
      { params: Promise.resolve({ id: appId, type: "drivingLicence" }) }
    );
    expect(docRes.status).toBe(200);
    expect(docRes.headers.get("Content-Type")).toBe("application/pdf");
    expect(docRes.headers.get("Cache-Control")).toBe("private, no-store");
    expect(docRes.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const auditRows = await query<{ action: string }>(
      "SELECT action FROM audit_logs WHERE entity_type = 'rider_application' AND entity_id = $1 ORDER BY created_at ASC",
      [appId]
    );
    const actions = auditRows.rows.map((r) => r.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "rider_application_submitted",
        "rider_application_reviewed",
        "rider_document_viewed",
      ])
    );
  });

  it("integrates Email OTP service (generate, spam blocklist, verify, single-use replay protection, and application email_verified_at)", async () => {
    // Allowlist middleware permits OTP endpoints cleanly
    const mwGen = await middleware(
      new NextRequest("http://localhost:3000/api/otp/generate", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      })
    );
    expect(mwGen.status).toBe(200);

    // Generates numeric, alphanumeric, and alphabet OTPs in sandbox mode
    const genRes = await generateOtp(
      new Request("http://localhost:3000/api/otp/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "localhost:3000" },
        body: JSON.stringify({
          email: "rider.otp@example.com",
          type: "numeric",
          organization: "AURUM EV",
        }),
      })
    );
    expect(genRes.status).toBe(200);
    const genJson = await genRes.json();
    expect(genJson.deliveryMode).toBe("sandbox");
    expect(genJson.devOtp).toMatch(/^\d{6}$/);

    // Rejects wrong OTP and counts attempts
    const badVerify = await verifyOtp(
      new Request("http://localhost:3000/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "rider.otp@example.com", otp: "000000" }),
      })
    );
    expect(badVerify.status).toBe(400);

    // Accepts valid OTP & returns single-use verificationToken
    const okVerify = await verifyOtp(
      new Request("http://localhost:3000/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "rider.otp@example.com", otp: genJson.devOtp }),
      })
    );
    expect(okVerify.status).toBe(200);
    const verifyJson = await okVerify.json();
    expect(verifyJson.verified).toBe(true);
    expect(typeof verifyJson.verificationToken).toBe("string");

    // Reusing the same OTP fails (single-use deleted)
    const replayVerify = await verifyOtp(
      new Request("http://localhost:3000/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "rider.otp@example.com", otp: genJson.devOtp }),
      })
    );
    expect(replayVerify.status).toBe(400);

    // Submitting rider application consumes emailVerificationToken & sets email_verified_at
    const validForm = new FormData();
    validForm.set("fullName", "Kabir Khan");
    validForm.set("phone", "+91 9811122334");
    validForm.set("email", "rider.otp@example.com");
    validForm.set("emailVerificationToken", verifyJson.verificationToken);
    validForm.set("city", "Delhi");
    validForm.set("consent", "true");
    validForm.set(
      "drivingLicence",
      new File([VALID_PNG_BYTES], "dl.png", { type: "image/png" })
    );

    const submitRes = await submitRiderApplication(
      new Request("http://localhost:3000/api/rider-applications", {
        method: "POST",
        body: validForm,
      })
    );
    expect(submitRes.status).toBe(201);
    const created = await submitRes.json();
    const rowRes = await query<{ email_verified_at: string | null }>(
      "SELECT email_verified_at FROM rider_applications WHERE reference_code = $1",
      [created.reference]
    );
    expect(rowRes.rows[0]?.email_verified_at).toBeTruthy();

    // Spam keyword rule blocks & adds email + IP to otp_blocklist
    process.env.BLOCK_KEYWORDS_RULES = "casino,viagra";
    try {
      const spamRes = await generateOtp(
        new Request("http://localhost:3000/api/otp/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            host: "localhost:3000",
            "x-forwarded-for": "203.0.113.99",
          },
          body: JSON.stringify({
            email: "spammer@example.com",
            organization: "Free Casino Bonus",
          }),
        })
      );
      expect(spamRes.status).toBe(400);
    } finally {
      delete process.env.BLOCK_KEYWORDS_RULES;
    }

    // Production without SMTP credentials never leaks devOtp
    const prevVitest = process.env.VITEST;
    process.env.VITEST = "false";
    process.env.VERCEL = "1";
    try {
      const prodNoSmtp = await generateOtp(
        new Request("https://aurumfleets.com/api/otp/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            host: "aurumfleets.com",
            "x-forwarded-for": "203.0.113.10",
          },
          body: JSON.stringify({ email: "prod@example.com" }),
        })
      );
      expect(prodNoSmtp.status).toBe(503);
    } finally {
      process.env.VITEST = prevVitest;
      delete process.env.VERCEL;
    }

    // Real TCP SMTP delivery path test (without printing devOtp)
    let capturedMime = "";
    const smtpServer = net.createServer((sock) => {
      let inData = false;
      sock.write("220 localhost ESMTP Mock\r\n");
      sock.on("data", (buf) => {
        const text = buf.toString("utf8");
        if (inData) {
          capturedMime += text;
          if (capturedMime.includes("\r\n.\r\n")) {
            inData = false;
            sock.write("250 2.0.0 OK queued\r\n");
          }
          return;
        }
        const upper = text.trim().toUpperCase();
        if (upper.startsWith("EHLO")) sock.write("250-localhost\r\n250 AUTH PLAIN\r\n");
        else if (upper.startsWith("AUTH PLAIN")) sock.write("235 2.7.0 Auth OK\r\n");
        else if (upper.startsWith("MAIL FROM")) sock.write("250 2.1.0 Originator OK\r\n");
        else if (upper.startsWith("RCPT TO")) sock.write("250 2.1.5 Recipient OK\r\n");
        else if (upper.startsWith("DATA")) {
          inData = true;
          sock.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (upper.startsWith("QUIT")) {
          sock.write("221 Bye\r\n");
          sock.end();
        }
      });
    });

    await new Promise<void>((res) => smtpServer.listen(0, "127.0.0.1", () => res()));
    const smtpAddress = smtpServer.address() as net.AddressInfo;

    process.env.SMTP_HOST = "127.0.0.1";
    process.env.SMTP_PORT = String(smtpAddress.port);
    process.env.SMTP_USER = "test-smtp-user@aurumfleets.com";
    process.env.SMTP_PASS = "test-smtp-pass";
    try {
      const smtpGenRes = await generateOtp(
        new Request("http://localhost:3000/api/otp/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "localhost:3000" },
          body: JSON.stringify({
            email: "smtp.rider@example.com",
            type: "numeric",
            organization: "AURUM EV",
          }),
        })
      );
      expect(smtpGenRes.status).toBe(200);
      const smtpGenJson = await smtpGenRes.json();
      expect(smtpGenJson.deliveryMode).toBe("smtp");
      expect(smtpGenJson.devOtp).toBeUndefined();

      const otpMatch = capturedMime.match(/Your AURUM EV OTP is (\d{6})\./);
      expect(otpMatch?.[1]).toMatch(/^\d{6}$/);

      const smtpVerifyRes = await verifyOtp(
        new Request("http://localhost:3000/api/otp/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "smtp.rider@example.com", otp: otpMatch![1] }),
        })
      );
      expect(smtpVerifyRes.status).toBe(200);
      const smtpVerifyJson = await smtpVerifyRes.json();
      expect(smtpVerifyJson.verified).toBe(true);
    } finally {
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_PORT;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      await new Promise<void>((res) => smtpServer.close(() => res()));
    }
  });
});
