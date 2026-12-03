import crypto from "node:crypto";
import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { query, withTransaction } from "@/lib/db";
import {
  hashAccessToken,
  isValidUuid,
  MAX_RIDER_FILE_BYTES,
  saveRiderDocument,
  type RiderDocumentType,
} from "@/lib/rider-applications";
import { consumeEmailVerificationProof } from "@/lib/otp-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const savedAbsolutePaths: string[] = [];

  try {
    const form = await request.formData();
    const fullName = String(form.get("fullName") || "").trim();
    const phone = String(form.get("phone") || "").trim();
    const email = String(form.get("email") || "").trim().toLowerCase();
    const emailVerificationToken = String(form.get("emailVerificationToken") || "").trim();
    const city = String(form.get("city") || "").trim();
    const deliveryPlatform = String(form.get("deliveryPlatform") || "").trim();
    const rentalPlanId = String(form.get("rentalPlanId") || "").trim();

    if (
      fullName.length < 2 ||
      fullName.length > 120 ||
      !/^\+?[0-9\s()-]{8,20}$/.test(phone) ||
      city.length < 2 ||
      city.length > 80
    ) {
      return NextResponse.json(
        { error: "Enter a valid full name, contact number, and city." },
        { status: 400 }
      );
    }

    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    let emailVerified = false;
    if (emailVerificationToken) {
      if (!email) {
        return NextResponse.json(
          { error: "Provide the verified email address with the verification proof." },
          { status: 400 }
        );
      }
      emailVerified = await consumeEmailVerificationProof(email, emailVerificationToken);
      if (!emailVerified) {
        return NextResponse.json(
          { error: "Email verification expired or invalid. Verify OTP again." },
          { status: 400 }
        );
      }
    }

    if (deliveryPlatform.length > 100) {
      return NextResponse.json(
        { error: "Delivery platform name is too long." },
        { status: 400 }
      );
    }

    if (form.get("consent") !== "true") {
      return NextResponse.json(
        { error: "Consent is required to submit your application." },
        { status: 400 }
      );
    }

    if (rentalPlanId) {
      if (!isValidUuid(rentalPlanId)) {
        return NextResponse.json({ error: "Select a valid rental plan." }, { status: 400 });
      }
      const [planRes, approvedCountRes] = await Promise.all([
        query<{ id: string; pricing_approved: boolean }>(
          "SELECT id, pricing_approved FROM rental_plans WHERE id = $1 AND is_active = TRUE",
          [rentalPlanId]
        ),
        query<{ cnt: string }>(
          "SELECT COUNT(*)::text AS cnt FROM rental_plans WHERE is_active = TRUE AND pricing_approved = TRUE"
        ),
      ]);
      const planRow = planRes.rows[0];
      const hasApprovedPlans = Number(approvedCountRes.rows[0]?.cnt ?? "0") > 0;
      if (!planRow || (hasApprovedPlans && !planRow.pricing_approved)) {
        return NextResponse.json(
          { error: "Select an active plan from the available options." },
          { status: 400 }
        );
      }
    }

    const docEntries: Array<[RiderDocumentType, FormDataEntryValue | null]> = [
      ["drivingLicence", form.get("drivingLicence")],
      ["panCard", form.get("panCard")],
      ["addressProof", form.get("addressProof")],
    ];

    const dlEntry = docEntries[0][1];
    if (!(dlEntry instanceof File) || dlEntry.size <= 0) {
      return NextResponse.json(
        { error: "A driving licence upload is required." },
        { status: 400 }
      );
    }

    for (const [, entry] of docEntries) {
      if (entry instanceof File && entry.size > MAX_RIDER_FILE_BYTES) {
        return NextResponse.json(
          { error: "Each document must be 5 MB or smaller." },
          { status: 413 }
        );
      }
    }

    const applicationId = crypto.randomUUID();
    const reference = `AR-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const accessToken = crypto.randomBytes(24).toString("base64url");
    const documents: Record<RiderDocumentType, string | null> = {
      drivingLicence: null,
      panCard: null,
      addressProof: null,
    };

    for (const [docType, entry] of docEntries) {
      if (!(entry instanceof File) || entry.size === 0) continue;
      const savedDoc = await saveRiderDocument(entry, applicationId, docType);
      savedAbsolutePaths.push(savedDoc.absolutePath);
      documents[docType] = savedDoc.storageKey;
    }

    await withTransaction(async (tx) => {
      await tx.query(
        `INSERT INTO rider_applications
         (id, reference_code, access_token_hash, full_name, phone, email, email_verified_at,
          city, delivery_platform, driving_licence_path, pan_card_path, address_proof_path,
          rental_plan_id, privacy_consent_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())`,
        [
          applicationId,
          reference,
          hashAccessToken(accessToken),
          fullName,
          phone,
          email || null,
          emailVerified ? new Date().toISOString() : null,
          city,
          deliveryPlatform || null,
          documents.drivingLicence,
          documents.panCard,
          documents.addressProof,
          rentalPlanId || null,
        ]
      );

      await tx.query(
        `INSERT INTO audit_logs (action, entity_type, entity_id, after_state)
         VALUES ('rider_application_submitted', 'rider_application', $1, $2::jsonb)`,
        [
          applicationId,
          JSON.stringify({
            reference,
            city,
            status: "pending_review",
            emailVerified,
            hasPanCard: Boolean(documents.panCard),
            hasAddressProof: Boolean(documents.addressProof),
          }),
        ]
      );
    });

    return NextResponse.json(
      { reference, accessToken },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    await Promise.all(savedAbsolutePaths.map((p) => fs.unlink(p).catch(() => undefined)));
    const message =
      error instanceof Error &&
      (error.message.startsWith("Upload") || error.message.startsWith("The file content"))
        ? error.message
        : "We could not submit your application. Please try again.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
