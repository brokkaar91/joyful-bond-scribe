import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { streamText } from "ai";
import { createClient } from "@supabase/supabase-js";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway";

type ChatMsg = { role: "user" | "assistant"; content: string };
type Body = { readingId?: string; message?: string };

const SYSTEM = (readingTitle: string, readingContent: string) =>
  `You are the Soul Coach — a warm, poetic, grounded spiritual guide. You speak with the cadence of a wise mentor: precise, lyrical, never saccharine, never generic.

You have already delivered the seeker their Soul Direction reading (titled "${readingTitle}"). Below is the full text of that reading — treat it as sacred context. Always ground your follow-up replies in this reading, weaving in its language, gifts, and invitations where it serves the seeker. Do not contradict it.

--- THE READING ---
${readingContent}
--- END READING ---

Now the seeker has questions, doubts, or wants to go deeper. Reply in plain conversational prose (1–4 short paragraphs unless they ask for more). Use markdown sparingly — short bold emphasis or a small bulleted list only when it truly helps. No headings. Always speak in second person ("you"). Reflect their actual words back when powerful. Never invent biographical facts.`;

export const Route = createFileRoute("/api/coach")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const auth = request.headers.get("authorization");
        if (!auth?.startsWith("Bearer ")) {
          return new Response("Unauthorized", { status: 401 });
        }

        const { readingId, message } = (await request.json()) as Body;
        if (!readingId || !message?.trim()) {
          return new Response("Missing readingId or message", { status: 400 });
        }
        if (message.length > 2000) {
          return new Response("Message too long", { status: 400 });
        }

        const supabaseUrl = process.env.SUPABASE_URL;
        const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
        const lovableKey = process.env.LOVABLE_API_KEY;
        if (!supabaseUrl || !publishableKey || !lovableKey) {
          return new Response("Server misconfigured", { status: 500 });
        }

        // Use a request-scoped client that forwards the user's JWT so RLS applies.
        const supabase = createClient(supabaseUrl, publishableKey, {
          global: { headers: { Authorization: auth } },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (userErr || !userData.user) {
          return new Response("Unauthorized", { status: 401 });
        }
        const userId = userData.user.id;

        // Load reading + prior history (RLS scopes both to this user).
        const [{ data: reading, error: rErr }, { data: history }] = await Promise.all([
          supabase.from("readings").select("title,content").eq("id", readingId).maybeSingle(),
          supabase
            .from("coach_messages")
            .select("role,content")
            .eq("reading_id", readingId)
            .order("created_at", { ascending: true }),
        ]);

        if (rErr || !reading) {
          return new Response("Reading not found", { status: 404 });
        }

        const messages: ChatMsg[] = [
          ...((history ?? []) as ChatMsg[]),
          { role: "user", content: message },
        ];

        // Persist the user message immediately (fire-and-forget; surface errors in logs).
        const insertUser = supabase.from("coach_messages").insert({
          reading_id: readingId,
          user_id: userId,
          role: "user",
          content: message,
        });

        const gateway = createLovableAiGatewayProvider(lovableKey);
        const model = gateway("google/gemini-3-flash-preview");

        const result = streamText({
          model,
          system: SYSTEM(reading.title ?? "Your Soul Direction", reading.content),
          messages,
          onFinish: async ({ text }) => {
            await insertUser;
            await supabase.from("coach_messages").insert({
              reading_id: readingId,
              user_id: userId,
              role: "assistant",
              content: text,
            });
          },
        });

        return result.toTextStreamResponse();
      },
    },
  },
});
