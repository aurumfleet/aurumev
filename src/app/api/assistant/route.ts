import { z } from "zod";
import { query } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-helpers";
import type { LiveKnowledgeContext } from "@/lib/aurum-knowledge";
import { generateGeminiAssistantReply } from "@/lib/gemini-assistant";
import {
  DEFAULT_CONTACT_SETTINGS,
  getSiteSetting,
  type ContactSettings,
} from "@/lib/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 25;

const assistantRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(500, "Question must be 500 characters or fewer."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(2000),
      })
    )
    .max(10)
    .optional()
    .default([]),
});

async function loadLiveKnowledgeContext(): Promise<LiveKnowledgeContext> {
  try {
    const [locationsRes, modelsRes, plansRes, faqsRes, contact] = await Promise.all([
      query<{
        city: string;
        state: string;
        hub_name: string;
        address: string | null;
        operating_hours: string | null;
      }>(
        "SELECT city, state, hub_name, address, operating_hours FROM locations WHERE is_active = TRUE ORDER BY city ASC"
      ),
      query<{
        brand: string;
        model_name: string;
        category: string;
        specs_verified: boolean;
        claimed_range_km: number | null;
        battery_capacity_kwh: number | null;
        top_speed_kmph: number | null;
        charging_time_hours: number | null;
        description: string | null;
      }>(
        "SELECT brand, model_name, category, specs_verified, claimed_range_km, battery_capacity_kwh, top_speed_kmph, charging_time_hours, description FROM vehicle_models WHERE is_published = TRUE ORDER BY created_at ASC"
      ),
      query<{
        plan_name: string;
        duration_type: string;
        category: string;
        description: string | null;
      }>(
        "SELECT plan_name, duration_type, category, description FROM rental_plans WHERE is_active = TRUE ORDER BY duration_type ASC"
      ),
      query<{
        category: string;
        question: string;
        answer: string;
      }>(
        "SELECT category, question, answer FROM faqs WHERE is_published = TRUE ORDER BY sort_order ASC, created_at ASC"
      ),
      getSiteSetting<ContactSettings>("contact_settings", DEFAULT_CONTACT_SETTINGS),
    ]);

    return {
      contact,
      locations: locationsRes.rows,
      models: modelsRes.rows,
      plans: plansRes.rows,
      faqs: faqsRes.rows,
    };
  } catch {
    return {};
  }
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = assistantRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid question", 400);
  }

  const liveContext = await Promise.race<LiveKnowledgeContext>([
    loadLiveKnowledgeContext(),
    new Promise<LiveKnowledgeContext>((resolve) =>
      setTimeout(() => resolve({}), 1500)
    ),
  ]);
  const result = await generateGeminiAssistantReply({
    message: parsed.data.message,
    history: parsed.data.history,
    liveContext,
  });
  return jsonOk(result);
}
