import { CheckIcon } from "lucide-react";
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperTitle,
  StepperTrigger,
} from "#components/ui/stepper";
import { cn } from "#lib/utils";

const STEPS = [
  { step: 1, title: "Úseky" },
  { step: 2, title: "Termín" },
  { step: 3, title: "Dopad" },
] as const;

/** "1 Úseky · 2 Termín · 3 Dopad": done steps link back, the current one is bold, future ones are greyed out. */
export function WizardSteps({
  current,
  reachable,
  locked = false,
  onStep,
}: {
  current: number;
  /** Highest step the user may jump to. */
  reachable: number;
  /** D-06: a computation runs; no step can be opened. */
  locked?: boolean;
  onStep: (step: number) => void;
}) {
  return (
    <Stepper
      value={String(current)}
      onValueChange={(v) => onStep(Number(v))}
      activationMode="manual"
      data-testid="wizard-stepper"
      aria-label="Kroky návrhu"
    >
      <StepperList className="flex flex-wrap gap-x-2">
        {STEPS.map(({ step, title }) => {
          const done = step < current;
          return (
            <StepperItem
              key={step}
              value={String(step)}
              completed={done}
              disabled={locked || step > reachable}
              className="flex-none"
            >
              <StepperTrigger
                className="h-11 gap-2 rounded-lg px-1 not-disabled:hover:bg-surface-tint disabled:opacity-100"
                aria-current={step === current ? "step" : undefined}
              >
                <StepperIndicator className="size-5">
                  {done ? <CheckIcon aria-hidden className="size-3" /> : step}
                </StepperIndicator>
                <StepperTitle
                  className={cn(
                    "text-sm",
                    step === current && "font-bold text-foreground",
                    done && "font-bold text-link",
                    step > current && "font-normal text-text-2",
                  )}
                >
                  {title}
                </StepperTitle>
              </StepperTrigger>
            </StepperItem>
          );
        })}
      </StepperList>
    </Stepper>
  );
}
