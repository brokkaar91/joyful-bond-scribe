import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { consumePendingReading } from "@/lib/pendingReading";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Sign in — Soul Direction" },
      { name: "description", content: "Sign in to save and revisit your soul direction readings." },
    ],
  }),
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const readingId = await consumePendingReading(data.session.user.id);
      if (readingId) navigate({ to: "/reading/$id", params: { id: readingId } });
      else navigate({ to: "/profile" });
    });
  }, [navigate]);

  async function afterSignIn(userId: string) {
    const readingId = await consumePendingReading(userId);
    if (readingId) navigate({ to: "/reading/$id", params: { id: readingId } });
    else navigate({ to: "/profile" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName || email.split("@")[0] },
          },
        });
        if (error) throw error;
        setInfo("Check your inbox to confirm your email, then sign in.");
        setMode("signin");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (error) throw error;
        setInfo("Check your inbox for a password reset link.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) await afterSignIn(data.user.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/auth",
    });
    if (result.error) {
      setError(result.error.message || "Google sign-in failed.");
      return;
    }
    if (result.redirected) return;
    const { data } = await supabase.auth.getSession();
    if (data.session) await afterSignIn(data.session.user.id);
  }

  const title =
    mode === "signin" ? "Welcome back" : mode === "signup" ? "Begin your journey" : "Reset your password";
  const subtitle =
    mode === "signin"
      ? "Sign in to revisit your readings."
      : mode === "signup"
      ? "Create an account to save your readings."
      : "We'll email you a link to choose a new password.";

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-md px-6 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Home
        </Link>

        <div className="mt-10 text-center">
          <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember glow">
            <Sparkles className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="font-display text-4xl">{title}</h1>
          <p className="mt-3 text-muted-foreground">{subtitle}</p>
        </div>

        <div className="mt-10 rounded-3xl border border-border bg-card/40 p-6 backdrop-blur-md">
          {mode !== "forgot" && (
            <>
              <button
                onClick={handleGoogle}
                className="w-full rounded-full border border-border bg-background/40 px-5 py-3 text-sm font-medium transition hover:bg-background/60"
              >
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                or
                <div className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "signup" && (
              <input
                type="text"
                placeholder="Your name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm focus:border-gold/50 focus:outline-none"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm focus:border-gold/50 focus:outline-none"
            />
            {mode !== "forgot" && (
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm focus:border-gold/50 focus:outline-none"
              />
            )}

            {error && <p className="text-sm text-destructive">{error}</p>}
            {info && <p className="text-sm text-gold">{info}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-ember px-5 py-3 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.01] disabled:opacity-50"
            >
              {loading
                ? "Please wait…"
                : mode === "signin"
                ? "Sign in"
                : mode === "signup"
                ? "Create account"
                : "Send reset link"}
            </button>
          </form>

          {mode === "signin" && (
            <button
              onClick={() => {
                setMode("forgot");
                setError(null);
                setInfo(null);
              }}
              className="mt-4 w-full text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Forgot password?
            </button>
          )}

          <button
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
              setInfo(null);
            }}
            className="mt-3 w-full text-center text-sm text-muted-foreground hover:text-foreground"
          >
            {mode === "signin"
              ? "No account yet? Create one"
              : mode === "signup"
              ? "Already have an account? Sign in"
              : "Back to sign in"}
          </button>
        </div>
      </div>
    </main>
  );
}
