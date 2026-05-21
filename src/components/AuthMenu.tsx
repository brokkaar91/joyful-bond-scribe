import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, BookHeart, User as UserIcon, Compass } from "lucide-react";
import { useAuth } from "@/lib/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AuthMenu() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return <div className="h-9 w-9 rounded-full border border-border bg-card/40" />;
  }

  if (!user) {
    return (
      <Link
        to="/auth"
        className="rounded-full px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
      >
        Sign in
      </Link>
    );
  }

  const label = (user.email ?? "?").slice(0, 1).toUpperCase();

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/60 text-sm font-medium text-foreground/90 transition hover:bg-card"
          aria-label="Open profile menu"
        >
          {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5 text-xs text-muted-foreground truncate">{user.email}</div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/journey" className="flex items-center gap-2">
            <Compass className="h-4 w-4" /> Your journey
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/profile" className="flex items-center gap-2">
            <BookHeart className="h-4 w-4" /> My sanctuary
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/quiz" className="flex items-center gap-2">
            <UserIcon className="h-4 w-4" /> New reading
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut} className="flex items-center gap-2 text-destructive focus:text-destructive">
          <LogOut className="h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
