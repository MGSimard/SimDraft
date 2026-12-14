import { IconTrash } from "@/components/Icons";
import { useDraftStore } from "@/lib/store/draftStore";

export function ButtonReset() {
  const reset = useDraftStore((state) => state.reset);
  const hasProgressToReset = useDraftStore(
    (state) => state.currentStepIndex > 0 || state.selectedChampion !== null || state.isOverridingAny()
  );

  const handleClick = () => {
    if (window.confirm("Are you sure you want to reset the draft?")) {
      reset();
    }
  };

  return (
    <button
      type="button"
      className="bottom-control"
      aria-label="Reset"
      onClick={handleClick}
      disabled={!hasProgressToReset}>
      <IconTrash aria-hidden="true" />
    </button>
  );
}
