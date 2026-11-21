// Empty layout scaffold: full-screen map region, 380 px floating panel (desktop), bottom sheet (phone).
export function AppShell() {
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[var(--map-land)]">
      <main
        id="mapa"
        aria-label="Mapa dopravy"
        className="absolute inset-0"
        data-testid="map-region"
      />

      <aside
        aria-labelledby="app-title"
        className="absolute top-4 bottom-4 left-4 hidden w-[380px] flex-col rounded-lg bg-card shadow-float md:flex"
        data-testid="panel"
      >
        <header className="flex items-center gap-3 border-b border-divider p-4">
          <span aria-hidden="true" className="h-6 w-1 rounded-sm bg-brand-red" />
          <h1 id="app-title" className="text-base font-bold">
            Plánovač uzavírek · Olomouc
          </h1>
        </header>
      </aside>

      <section
        aria-labelledby="app-title-phone"
        className="absolute inset-x-0 bottom-0 flex h-[420px] flex-col rounded-t-lg bg-card shadow-float md:hidden"
        data-testid="bottom-sheet"
      >
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-brand-grey" />
        <header className="p-4">
          <h1 id="app-title-phone" className="text-base font-bold">
            Plánovač uzavírek · Olomouc
          </h1>
        </header>
      </section>
    </div>
  );
}
