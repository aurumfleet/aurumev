import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { answerAurumQuestion } from "../src/lib/aurum-knowledge";
import { generateGeminiAssistantReply } from "../src/lib/gemini-assistant";
import { POST as assistantPost } from "../src/app/api/assistant/route";
import { query, resetDbForTests } from "../src/lib/db";

describe("AURUM AI Concierge Knowledge Engine & API", () => {
  beforeAll(async () => {
    process.env.VITEST = "true";
    process.env.DATABASE_URL = "pglite://memory";
    await resetDbForTests();
    await query("SELECT 1");
  });

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    vi.unstubAllGlobals();
  });

  it("answers founder and leadership queries with Priyank Vashishtha only", () => {
    const res = answerAurumQuestion("Who is the founder and owner of Aurum EV?");
    expect(res.reply).toContain("Priyank Vashishtha");
    expect(res.reply).not.toContain("Harsh Sharma");
    expect(res.matchedTopics).toContain("founder-leadership");
  });

  it("answers Delhi & Noida hub locations, hours, and support contact", () => {
    const res = answerAurumQuestion("Noida aur Delhi office kaha hai aur timing kya hai?");
    expect(res.reply).toContain("Sector 65, Noida");
    expect(res.reply).toContain("Netaji Subhash Place");
    expect(res.reply).toContain("+91 77799 90277");
    expect(res.reply).toContain("info@aurumfleets.com");

    const noidaOnly = answerAurumQuestion("Noida office address kya hai?");
    expect(noidaOnly.reply).toContain("Sector 65, Noida");
    expect(noidaOnly.reply).not.toContain("Netaji Subhash Place");
    expect(noidaOnly.reply.length).toBeLessThan(260);
  });

  it("computes exact tier details when asking about 10 EVs or 25 EVs investment", () => {
    const res10 = answerAurumQuestion("10 EV invest karne me kitna paisa aur monthly rental milega?");
    expect(res10.reply).toContain("₹7,00,000");
    expect(res10.reply).toContain("₹50,000");
    expect(res10.reply).toContain("₹24,00,000");

    const res25 = answerAurumQuestion("Tell me about the 25 EVs tier");
    expect(res25.reply).toContain("₹17,50,000");
    expect(res25.reply).toContain("₹1,30,000");
    expect(res25.reply).toContain("₹62,40,000");
  });

  it("answers KYC documents, delivery partner plans, B2B fleet, and policies", () => {
    const kyc = answerAurumQuestion("KYC me kaunse documents chahiye?");
    expect(kyc.reply).toContain("Aadhaar");
    expect(kyc.reply).toContain("PAN");
    expect(kyc.reply).toContain("Driving Licence");

    const delivery = answerAurumQuestion("Can I rent for Zomato Blinkit delivery without buying a scooter?");
    expect(delivery.reply).toContain("Blinkit");
    expect(delivery.reply).toContain("Zomato");

    const b2b = answerAurumQuestion("Need bulk corporate fleet for B2B logistics with GST invoicing");
    expect(b2b.reply).toContain("Consolidated GST Invoicing");

    const refund = answerAurumQuestion("What is your cancellation and security deposit refund policy?");
    expect(refund.reply).toContain("Security deposit");
  });

  it("handles Hinglish FAQ breakdown and charging queries", () => {
    const breakdown = answerAurumQuestion("Agar scooter beech raste me kharab ho jaye to kya kare?");
    expect(breakdown.reply).toContain("+91 77799 90277");
    expect(breakdown.reply.toLowerCase()).toContain("maintenance");
  });

  it("serves live DB-backed JSON from POST /api/assistant and rejects empty payloads", async () => {
    const badRes = await assistantPost(
      new Request("http://localhost:3000/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "   " }),
      })
    );
    expect(badRes.status).toBe(400);

    const okRes = await assistantPost(
      new Request("http://localhost:3000/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Give me all 5 EV investment tiers" }),
      })
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as { reply: string; quickActions: unknown[] };
    expect(body.reply).toContain("₹70,000");
    expect(body.reply).toContain("50 EVs");
    expect(body.quickActions.length).toBeGreaterThan(0);
  });

  it("uses Gemini API with website grounding & safe action allowlist when GEMINI_API_KEY is configured", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      reply: "Namaste! Noida Sector 65 hub par **Mon–Sat, 09:00 AM – 07:00 PM IST** aa sakte hain.",
                      highlights: [{ label: "Hub", value: "B 130, Sector 65, Noida" }],
                      followUps: ["Documents kya lagenge?"],
                      actionPaths: ["/locations", "https://evil.example/phish", "whatsapp"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await generateGeminiAssistantReply({
      message: "Noida hub kab open rehta hai?",
      history: [{ role: "user", text: "Hi" }],
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(res.engine).toBe("gemini");
    expect(res.model).toBe("gemini-3.5-flash-lite");
    expect(res.reply).toContain("Sector 65");
    expect(res.quickActions.some((a) => a.href === "/locations")).toBe(true);
    expect(res.quickActions.some((a) => a.href.includes("evil.example"))).toBe(false);
  });

  it("falls back cleanly to deterministic website knowledge if Gemini API errors", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Service Unavailable", { status: 503 }))
    );

    const res = await generateGeminiAssistantReply({
      message: "Who is the founder?",
    });

    expect(res.engine).toBe("knowledge-fallback");
    expect(res.reply).toContain("Priyank Vashishtha");
  });
});
