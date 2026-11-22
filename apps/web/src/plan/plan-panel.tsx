import { useAppSearch, useSetSearch } from "#lib/search";
import { StepImpact } from "./step-impact";
import { StepSections } from "./step-sections";
import { StepTerm } from "./step-term";
import { StreetSearch } from "./street-search";
import { WizardSteps } from "./wizard-steps";

/** Content of the "Plán" tab: search, then the 3-step closure wizard. */
export function PlanPanel() {
  const { seg, step, closure } = useAppSearch();
  const set = useSetSearch();
  if (seg.length === 0) {
    return (
      <>
        <StreetSearch />
        <p className="text-sm text-text-2">Klikněte na úsek v mapě nebo vyhledejte ulici.</p>
      </>
    );
  }
  return (
    <>
      <WizardSteps
        current={step}
        reachable={closure ? 3 : Math.max(step, 2)}
        onStep={(s) => set({ step: s })}
      />
      {step === 1 && (
        <>
          <StreetSearch />
          <StepSections />
        </>
      )}
      {step === 2 && <StepTerm />}
      {step === 3 && (closure ? <StepImpact /> : <StepTerm />)}
    </>
  );
}
