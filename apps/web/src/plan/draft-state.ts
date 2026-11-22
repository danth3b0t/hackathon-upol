import { useSyncExternalStore } from "react";

/**
 * Unsaved Termín values, kept while the user moves between steps (the form unmounts) and compared with the
 * saved closure to tell whether the computed result still describes what is on screen.
 */
export interface TermValues {
  title: string;
  from: string;
  to: string;
  days: number[];
  hourFrom: number;
  hourTo: number;
}

let draft: { owner: string; values: TermValues } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setTermDraft(owner: string, values: TermValues | null) {
  draft = values ? { owner, values } : null;
  emit();
}
export function getTermDraft(owner: string) {
  return draft?.owner === owner ? draft.values : null;
}
export function useTermDraft(owner: string) {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => getTermDraft(owner),
  );
}

/** Same material term (the title is not material: it does not change the computed result). */
export const sameTerm = (a: TermValues, b: TermValues) =>
  a.from === b.from &&
  a.to === b.to &&
  a.hourFrom === b.hourFrom &&
  a.hourTo === b.hourTo &&
  a.days.join() === b.days.join();

export const sameEdges = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();
