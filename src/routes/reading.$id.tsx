import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { useEffect, useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reading/$id")({
  component: SavedReading,
  head: () => ({
    meta: [{ title: "Your Saved Reading — Soul Direction" }],
  }),
});

function renderMarkdown(md: string) {
  const lines = md.split("\n");
  const out: React.ReactElement[] = [];
  let list: string[] = [];
  const inline = (s: string) =>
    s
      .replace(/\*\*(.+?)\*\*/g, '<strong class="text-foreground">$1</strong>')
      .replace(/\*(.+?)\*/g, '<em class="text-gold">$1</em>');
  const flush = () => {
    if (list.length) {
      out.push(
        <ul key={`ul-${out.length}`} className="my-4 space-y-2 pl-5 list-disc marker:text-gold/70">
          {list.map((li, i) => (
            <li key={i} className="text-foreground/90" dangerouslySetInnerHTML={{ __html: inline(li) }} />
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flush(); continue; }
    if (line.startsWith("# ")) {
      flush();
      out.push(<h1 key={out.length} className="font-display text-4xl md:text-5xl mt-2 mb-4 text-gradient-aurora">{line.slice(2)}</h1>);
    } else if (line.startsWith("## ")) {
      flush();
      out.push(<h2 key={out.length} className="font-display text-2xl md:text-3xl mt-8 mb-3">{line.slice(3)}</h2>);
    } else if (/^[-*]\s+/.test(line)) {
      list.push(line.replace(/^[-*]\s+/, ""));
    } else {
      flush();
      out.push(<p key={out.length} className="my-3 leading-relaxed text-foreground/90" dangerouslySetInnerHTML={{ __html: inline(line) }} />);
    }
  }
  flush();
  return out;
}

function SavedReading() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [content, setContent] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        navigate({ to: "/auth" });
        return;
      }
      const { data, error } = await supabase
        .from("readings")
        .select("content,created_at")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) {
        setError("We couldn't find that reading.");
        return;
      }
      setContent(data.content);
      setCreatedAt(data.created_at);
    })();
  }, [id, navigate]);

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-12">
        <Link to="/profile" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to your readings
        </Link>

        <div className="mt-10 text-center">
          <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember glow">
            <Sparkles className="h-6 w-6 text-primary-foreground" />
          </div>
          {createdAt && (
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              {new Date(createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}
            </p>
          )}
        </div>

        <article className="mt-10 rounded-3xl border border-border bg-card/40 p-8 md:p-10 backdrop-blur-md">
          {error && <p className="text-destructive text-center">{error}</p>}
          {!error && !content && <p className="text-muted-foreground italic text-center">Loading…</p>}
          {content && <div className="prose-soul">{renderMarkdown(content)}</div>}
        </article>
      </div>
    </main>
  );
}
