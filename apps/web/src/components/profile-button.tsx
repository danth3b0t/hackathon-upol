import { LogInIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "#components/ui/avatar";
import { Button } from "#components/ui/button";
import { useSession } from "#lib/api";

/** Profile in the panel header (design "Profil", 44 × 44): initials, or "Přihlásit se" when signed out. */
export function ProfileButton() {
  const { data } = useSession();
  const user = data?.user;
  if (!user) {
    return (
      <Button variant="ghost" size="icon" aria-label="Přihlásit se" className="rounded-full">
        <LogInIcon aria-hidden />
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      aria-label={`${user.name} · ${user.org.name}`}
    >
      <Avatar className="size-8 border border-border-strong">
        <AvatarFallback className="bg-surface-tint text-xs font-medium text-foreground">
          {user.initials}
        </AvatarFallback>
      </Avatar>
    </Button>
  );
}
