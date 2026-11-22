import { Alert, AlertDescription, AlertTitle } from "#components/ui/alert";
import { useAppSearch, useSetSearch } from "#lib/search";
import { useJobLock } from "./jobs";
import { useResultBinding } from "./result-binding";
import { PlannerList } from "../planner/planner-list";
import { StepImpact } from "./step-impact";
import { StepSections } from "./step-sections";
import { StepTerm } from "./step-term";
import { StreetSearch } from "./street-search";
import { WizardSteps } from "./wizard-steps";

/** Content of the "Plán" tab: search, then the 3-step closure wizard. */
export function PlanPanel() {
  const { seg, step, closure, mode } = useAppSearch();
  const set = useSetSearch();
  const { stale, sectionsChanged } = useResultBinding();
  const { locked } = useJobLock();
  if (mode === "planovane") return <PlannerList />;
  if (seg.length === 0) {
    return (
      <>
        <StreetSearch />
        <p className="text-sm text-text-2">
          Vyberte úseky v mapě nebo vyhledáním a porovnejte modelový dopad uzavírky na dopravu.
        </p>
      </>
    );
  }
  return (
    <>
      <WizardSteps
        current={locked ? 3 : stale && step === 3 ? 2 : step}
        reachable={closure ? (stale ? 2 : 3) : Math.max(step, 2)}
        locked={locked}
        onStep={(s) => set({ step: s })}
      />
      {locked ? (
        <StepImpact />
      ) : (
        <>
          {step === 1 && (
            <>
              <StreetSearch />
              <StepSections />
            </>
          )}
          {step === 2 && <StepTerm />}
          {step >= 2 && closure && stale && (
            <Alert data-testid="result-stale">
              <AlertTitle>Výsledek neodpovídá změnám</AlertTitle>
              <AlertDescription>
                {sectionsChanged ? "Změnili jste úseky" : "Změnili jste termín"} od posledního
                výpočtu. Dopad se zobrazí po novém výpočtu.
              </AlertDescription>
            </Alert>
          )}
          {step === 3 && (closure && !stale ? <StepImpact /> : <StepTerm />)}
        </>
      )}
    </>
  );
}
