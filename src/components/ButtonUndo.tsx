import { IconUndo } from "@/components/Icons";
import { useDraftStore } from "@/lib/store/draftStore";

export function ButtonUndo() {
  const undoStep = useDraftStore((state) => state.undoStep);
  const canUndo = useDraftStore((state) => state.currentStepIndex > 0 && !state.isOverridingAny());

  return (
    <button type="button" className="bottom-control" aria-label="Undo" onClick={undoStep} disabled={!canUndo}>
      <IconUndo aria-hidden="true" />
    </button>
  );
}
