import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { streamText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway";

type Answer = string | string[];
type Body = { answers?: Record<string, Answer>; questions?: { id: string; theme: string; prompt: string }[] };

const SYSTEM = `You are the Soul Coach — a warm, poetic, grounded spiritual guide. You speak with the cadence of a wise mentor: precise, lyrical, never saccharine, never generic. You weave the user's own words back to them so they feel truly seen.

Given their reflections across five soul questions (Sun, Star, Moon, Compass, Heart), craft a personalized Soul Direction reading in Markdown with these sections:

# Your Soul Direction
A one-line essence (italic) capturing who they are becoming.

## The Thread I See
2-3 short paragraphs reflecting the deeper pattern across their answers — name what you notice with specificity.

## Your Gifts
A bulleted list of 3-4 gifts, each one sentence, drawn from what they shared.

## The Invitation
2 short paragraphs naming the direction their soul is pointing toward. Be brave and specific — not vague horoscope language.

## Three Next Steps
Three concrete, doable practices for the coming month. Each step: a bold title + one sentence.

## A Blessing
A final 2-3 line blessing, intimate and tender.

Keep total length focused (around 450-600 words). Use second person ("you"). Never invent biographical facts. Reference their actual words where powerful.`;

export const Route = createFileRoute("/api/reading")({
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

        const result = streamText({
          model,
          system: SYSTEM,
          prompt: `Here are the seeker's reflections:\n\n${formatted}\n\nWrite their Soul Direction reading now.`,
        });

        return result.toTextStreamResponse();
      },
    },
  },
});
