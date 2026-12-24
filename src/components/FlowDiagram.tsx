import { Check } from 'lucide-react';

export interface FlowStep {
  id: string;
  label: string;
  hint: string;
  status: 'done' | 'current' | 'upcoming';
  onClick?: () => void;
}

interface FlowDiagramProps {
  steps: FlowStep[];
}

export function FlowDiagram({ steps }: FlowDiagramProps) {
  return (
    <div
      aria-label="Guided setup progress diagram"
      className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 md:p-5 overflow-x-auto log-scroll"
    >
      <div className="flex items-start justify-between gap-2 min-w-[600px]">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const nextDoneOrCurrent = !isLast && (step.status === 'done');
          const lineAnimated = !isLast && step.status === 'current';

          return (
            <div key={step.id} className="flex-1 flex items-start min-w-0">
              <button
                type="button"
                onClick={step.onClick}
                aria-current={step.status === 'current' ? 'step' : undefined}
                className="group flex flex-col items-center text-center gap-2 shrink-0 w-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-md p-1"
              >
                <span className="relative flex items-center justify-center w-9 h-9">
                  {step.status === 'current' && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border-2 border-teal-500/60 dark:border-teal-400/60 animate-node-ring"
                    />
                  )}
                  <span
                    className={`relative flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold transition-colors tabular-nums ${
                      step.status === 'done'
                        ? 'bg-teal-700 text-white dark:bg-teal-600'
                        : step.status === 'current'
                          ? 'bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border-2 border-teal-600 dark:border-teal-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 group-hover:border-slate-400'
                    }`}
                  >
                    {step.status === 'done' ? <Check className="w-4 h-4" /> : index + 1}
                  </span>
                </span>
                <span className="space-y-0.5">
                  <span
                    className={`block text-xs font-semibold leading-tight ${
                      step.status === 'current'
                        ? 'text-teal-800 dark:text-teal-300'
                        : step.status === 'done'
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {step.label}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {step.hint}
                  </span>
                </span>
              </button>

              {!isLast && (
                <div className="flex-1 pt-4 px-1" aria-hidden="true">
                  <svg
                    viewBox="0 0 100 8"
                    preserveAspectRatio="none"
                    className="w-full h-2 overflow-visible"
                  >
                    <line
                      x1="0"
                      y1="4"
                      x2="100"
                      y2="4"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="text-slate-200 dark:text-slate-800"
                    />
                    {nextDoneOrCurrent && (
                      <line
                        x1="0"
                        y1="4"
                        x2="100"
                        y2="4"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        className="text-teal-600 dark:text-teal-500"
                      />
                    )}
                    {lineAnimated && (
                      <line
                        x1="0"
                        y1="4"
                        x2="100"
                        y2="4"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeDasharray="6 6"
                        className="text-teal-600 dark:text-teal-400 animate-flow-dash"
                      />
                    )}
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
