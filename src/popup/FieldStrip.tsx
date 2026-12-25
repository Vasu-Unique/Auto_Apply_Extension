import type { PlanItem } from '../matching/planner';
import { cx } from '../ui/components';
import type { ReviewState } from './ReviewList';

const FILL: Record<ReviewState, string> = {
  filled: 'bg-done', ready: 'bg-surface ring-1 ring-inset ring-done', existing: 'bg-field', draft: 'bg-blue', suggested: 'bg-yellow', attention: 'bg-orange',
};
const NAME: Record<ReviewState, string> = {
  filled: 'filled', ready: 'ready to fill', existing: 'already answered', draft: 'draft to review', suggested: 'needs a check', attention: 'needs you',
};

/** The form in miniature: one block per question, in page order. Click one to jump to it. */
export function FieldStrip({ plan, states, onPick }: { plan: PlanItem[]; states: ReviewState[]; onPick: (item: PlanItem) => void }) {
  return (
    <div className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(12px,1fr))] gap-1" role="group" aria-label="Questions in page order">
      {plan.map((item, i) => {
        const text = `${item.field.label || item.source || 'Unnamed field'}: ${NAME[states[i]]}`;
        return <button key={item.id} type="button" title={text} aria-label={text} onClick={() => onPick(item)} className={cx('h-6 rounded-md transition-colors hover:opacity-75', FILL[states[i]])} />;
      })}
    </div>
  );
}
