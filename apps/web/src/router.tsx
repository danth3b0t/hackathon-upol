import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell } from "./app-shell";

// Typed, URL-backed screen state. Invalid values fall back instead of throwing.
/** First weekday of the demo data (design: Po 3. 5. 2027). */
export const DEFAULT_DATE = "2027-05-03";

export const searchSchema = z.object({
  tab: z.enum(["plan", "uzavirky", "podklady"]).catch("plan"),
  hour: z.coerce.number().int().min(0).max(23).catch(7),
  mode: z.enum(["doprava", "planovane"]).catch("doprava"),
  date: z.iso.date().catch(DEFAULT_DATE),
  /** Result view of a computed closure. */
  view: z.enum(["celkovy", "zmena", "objizdky"]).catch("zmena"),
  /** Sections of the closure draft. */
  seg: z.array(z.string().min(1)).max(200).catch([]),
  /** Wizard step: 1 Úseky, 2 Termín, 3 Dopad. */
  step: z.coerce.number().int().min(1).max(3).catch(1),
  /** Planner period start (D-04); the period is 3 months. */
  from: z.iso.date().optional().catch(undefined),
  /** Planner status filter. */
  status: z.enum(["vse", "pending", "approved"]).catch("vse"),
  /** Closure shown in the panel (draft being edited, or a detail). */
  closure: z.string().min(1).optional().catch(undefined),
  /** Closure detail in the Uzavírky tab (D-10 / D-12). */
  detail: z.coerce.number().int().positive().optional().catch(undefined),
});
export type Search = z.infer<typeof searchSchema>;

const rootRoute = createRootRoute({
  validateSearch: searchSchema,
  component: Outlet,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: AppShell,
});

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute]) });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
