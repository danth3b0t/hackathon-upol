import { type DemoUser, listDemoUsers, login, logout } from "@uzavirky/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogInIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "#components/ui/avatar";
import { Button } from "#components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#components/ui/dropdown-menu";
import { unwrap, useSession } from "#lib/api";
import { ClosuresMenuItem } from "../features/lifecycle/phone-closures";

const ROLE: Record<string, string> = { applicant: "žadatel", reviewer: "posuzovatel" };

/** Profile in the panel header (design "Profil", 44 × 44); demo sign-in by picking a seeded user. */
export function ProfileButton() {
  const qc = useQueryClient();
  const { data } = useSession();
  const user = data?.user;
  const users = useQuery({
    queryKey: ["/api/demo-users"],
    queryFn: ({ signal }) => unwrap<DemoUser[]>(listDemoUsers({ signal })),
    enabled: !user && !!data?.demo_login,
    staleTime: Infinity,
  });
  const after = async () => {
    await qc.invalidateQueries();
  };
  if (!user) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              data-testid="login-button"
            />
          }
          aria-label="Přihlásit se"
        >
          <LogInIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Přihlásit se jako (ukázkové účty)</DropdownMenuLabel>
            {users.isError && (
              <p className="px-2 py-1.5 text-xs text-text-2">Přihlášení teď není dostupné.</p>
            )}
            {(users.data ?? []).map((u) => (
              <DropdownMenuItem
                key={u.id}
                className="min-h-11 flex-col items-start gap-0"
                onClick={async () => {
                  await login({ user_id: u.id });
                  await after();
                }}
              >
                <span className="font-bold">{u.name}</span>
                <span className="text-xs text-text-2">
                  {u.org.name} · {ROLE[u.role] ?? u.role}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="rounded-full" data-testid="user-menu" />
        }
      >
        <span className="sr-only">
          {user.name} · {user.org.name}
        </span>
        <Avatar aria-hidden className="size-8 border border-border-strong">
          <AvatarFallback className="bg-surface-tint text-xs font-medium text-foreground">
            {user.initials}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col">
            <span className="font-bold text-foreground">{user.name}</span>
            <span className="text-xs font-normal">
              {user.org.name} · {ROLE[user.role] ?? user.role}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <ClosuresMenuItem />
        <DropdownMenuItem
          className="min-h-11"
          onClick={async () => {
            await logout();
            await after();
          }}
        >
          Odhlásit se
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
