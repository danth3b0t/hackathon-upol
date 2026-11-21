import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell } from "./app-shell";

// Typed, URL-backed screen state. Invalid values fall back instead of throwing.
export const searchSchema = z.object({
  tab: z.enum(["plan", "uzavirky", "podklady"]).catch("plan"),
  hour: z.coerce.number().int().min(0).max(23).catch(7),
  mode: z.enum(["doprava", "planovane"]).catch("doprava"),
});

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
