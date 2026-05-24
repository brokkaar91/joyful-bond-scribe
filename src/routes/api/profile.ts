import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { generateObject } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway";

type Answer = string | string[];
type Body = {
  answers?: Record<string, Answer>;
  questions?: { id: string; theme: string; prompt: string }[];
};

const profileSchema = z.object({
  archetype: z.object({
    name: z.string().describe("A 2-3 word poetic archetype name, e.g. 'The Quiet Cartographer', 'The Tender Builder'."),
    tagline: z.string().describe("A single evocative sentence describing this archetype, under 90 chars."),
    element: z.enum(["Fire", "Water", "Earth", "Air", "Aether"]).describe("Their primary elemental energy."),
    symbol: z.string().describe("A single short symbolic motif, e.g. 'A lantern on a long road', 'A river finding stone'."),
  }),
  essence_words: z
    .array(z.string())
    .length(5)
    .describe("Five single words that capture their inner essence."),
  traits: z
    .array(
      z.object({
        name: z.string().describe("Trait label, 1-2 words."),
        score: z.number().min(20).max(100).describe("Strength score 20-100."),
      })
    )
    .length(6)
    .describe("Six personality/soul traits with scores, varied (not all 90+)."),
  strengths: z.array(z.string()).length(4).describe("Four short specific strength sentences."),
  growth_edges: z.array(z.string()).length(3).describe("Three gentle growth edges — short sentences."),
  career_directions: z
    .array(
      z.object({
        title: z.string().describe("A concrete working/career direction, e.g. 'Somatic coach', 'UX researcher in healthcare'."),
        fit: z.number().min(60).max(100).describe("Fit score 60-100."),
        why: z.string().describe("Two specific sentences explaining why this fits THIS person, referencing their answers."),
        day_in_life: z.string().describe("One vivid sentence painting a day-in-the-life."),
        first_step: z.string().describe("One concrete first step they could take this month."),
        trait_drivers: z
          .array(
            z.object({
              trait: z.string().describe("Must match one of the trait names listed above exactly."),
              weight: z.number().min(10).max(60).describe("Percentage contribution to the fit, 10-60."),
            })
          )
          .length(3)
          .describe("The THREE traits from the traits array that most drive this direction's fit. Weights should sum to roughly 100."),
      })
    )
    .length(4)
    .describe("Four working directions ordered by fit, descending."),
});

export const Route = createFileRoute("/api/profile")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const { answers, questions } = (await request.json()) as Body;
        if (!answers || !questions) return new Response("Missing data", { status: 400 });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const formatted = questions
          .map((q) => {
            const a = answers[q.id];
            const value = Array.isArray(a) ? a.join(", ") : a ?? "(no answer)";
            return `**${q.theme} — ${q.prompt}**\n${value}`;
          })
          .join("\n\n");

        const gateway = createLovableAiGatewayProvider(key);
        const model = gateway("google/gemini-3-flash-preview");

        try {
          const { object } = await generateObject({
            model,
            schema: profileSchema,
            system:
              "You are the Soul Coach — a poetic, grounded guide who turns reflections into a precise soul profile. Be specific, never generic. Reference the seeker's own words. Career directions must be REAL, varied, and concretely tied to what they shared — not horoscope vagueness.",
            prompt: `Here are the seeker's reflections:\n\n${formatted}\n\nReturn their structured Soul Profile JSON.`,
          });
          return new Response(JSON.stringify(object), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : "profile failed";
          const status = /429/.test(msg) ? 429 : /402/.test(msg) ? 402 : 500;
          return new Response(msg, { status });
        }
      },
    },
  },
});
