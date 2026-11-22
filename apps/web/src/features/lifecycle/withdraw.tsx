import { withdrawClosure } from "@uzavirky/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Undo2Icon } from "lucide-react";
import { useState } from "react";
import { Button } from "#components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#components/ui/dialog";
import { toast } from "#components/ui/toast";
import { type Closure, unwrap } from "#lib/api";

/** Applicant takes back a pending or approved closure (D-08, D-12), after a confirmation. */
export function WithdrawAction({ closure }: { closure: Closure }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const w = useMutation({
    mutationFn: () => unwrap<Closure>(withdrawClosure(closure.id, {})),
    onSuccess: async () => {
      setOpen(false);
      toast.add({ title: "Žádost je stažena", type: "success", priority: "low" });
      await qc.invalidateQueries({ queryKey: ["/api/closures"] });
    },
  });
  if (!closure.can.withdraw) return null;
  const approved = closure.status === "approved";
  return (
    <>
      <Button
        variant={approved ? "tertiary" : "destructive"}
        data-testid="withdraw-closure"
        onClick={() => setOpen(true)}
        className="whitespace-normal"
      >
        <Undo2Icon aria-hidden />
        {approved ? "Stáhnout žádost (uzavírka se nebude konat)" : "Stáhnout žádost"}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !w.isPending && setOpen(o)}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[500px]"
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Stáhnout žádost?</DialogTitle>
            <DialogDescription className="text-text-2">
              {closure.title}
              {closure.ref_no && ` · ${closure.ref_no}`}.{" "}
              {approved
                ? "Uzavírka se nebude konat a zmizí z plánovaných uzavírek."
                : "Posuzovatel ji přestane vidět ve frontě k posouzení."}{" "}
              Krok nelze vrátit. Posuzovatele informujte i mimo aplikaci.
            </DialogDescription>
          </DialogHeader>
          {w.isError && (
            <p role="alert" className="text-sm text-status-rejected">
              Stažení se nepodařilo:{" "}
              {w.error instanceof Error ? w.error.message : "zkuste to znovu"}.
            </p>
          )}
          <DialogFooter className="mx-0 mb-0 border-0 bg-transparent p-0">
            <Button variant="secondary" disabled={w.isPending} onClick={() => setOpen(false)}>
              Zrušit
            </Button>
            <Button variant="destructive" disabled={w.isPending} onClick={() => w.mutate()}>
              <Undo2Icon aria-hidden />
              {w.isPending ? "Stahuje se…" : "Stáhnout žádost"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
