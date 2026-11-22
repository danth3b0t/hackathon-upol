import type { ReactNode } from "react";
import { ScrollArea } from "#components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#components/ui/tabs";
import type { Search } from "../router";
import { useAppSearch, useSetSearch } from "#lib/search";
import { ProfileButton } from "./profile-button";

export type Tab = Search["tab"];
const TABS: { value: Tab; label: string }[] = [
  { value: "plan", label: "Plán" },
  { value: "uzavirky", label: "Uzavírky" },
  { value: "podklady", label: "Podklady" },
];

/** Logo, title and profile (design "Záhlaví" of "Panel – plovoucí"). */
export function PanelHeader({ titleId }: { titleId: string }) {
  return (
    // Wraps the title onto its own line with large text instead of breaking words.
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="w-[132px] shrink-0 text-xs leading-tight font-bold">Statutární město Olomouc</p>
      <h1 id={titleId} className="min-w-[7.5rem] flex-1 text-sm font-bold">
        Plánovač uzavírek<span className="sr-only"> · Olomouc</span>
      </h1>
      <ProfileButton />
    </div>
  );
}

/** Plán | Uzavírky | Podklady, bound to the URL; hidden tabs stay mounted so a draft is never lost. */
export function PanelTabs({ content }: { content: Record<Tab, ReactNode> }) {
  const { tab } = useAppSearch();
  const set = useSetSearch();
  return (
    <Tabs
      value={tab}
      onValueChange={(v) => set({ tab: v as Tab })}
      className="min-h-0 flex-1 gap-0"
    >
      <TabsList variant="line" className="mx-4 w-auto border-b border-divider p-0">
        {TABS.map((t) => (
          <TabsTrigger
            key={t.value}
            value={t.value}
            className="h-11 text-sm font-normal text-text-2 data-active:font-bold data-active:text-foreground group-data-horizontal/tabs:after:bottom-[-1px] group-data-horizontal/tabs:after:h-[3px] after:bg-brand-red"
          >
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {TABS.map((t) => (
        <TabsContent
          key={t.value}
          value={t.value}
          keepMounted
          className="min-h-0 flex-1 data-hidden:hidden"
        >
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-4 p-4">{content[t.value]}</div>
          </ScrollArea>
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** Floating 380 px panel on the right (desktop). */
export function DesktopPanel({ content }: { content: Record<Tab, ReactNode> }) {
  return (
    <aside
      id="panel"
      tabIndex={-1}
      aria-labelledby="app-title"
      data-testid="panel"
      className="absolute top-4 right-4 bottom-4 flex w-[380px] flex-col overflow-hidden rounded-lg bg-white shadow-float outline-none"
    >
      <div aria-hidden className="h-1 shrink-0 bg-brand-red" />
      <div className="flex flex-col gap-3 px-4 pt-4">
        <PanelHeader titleId="app-title" />
      </div>
      <PanelTabs content={content} />
    </aside>
  );
}
