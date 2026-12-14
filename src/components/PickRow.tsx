import { useDraftStore } from "@/lib/store/draftStore";
import { ACTION_TYPE, TEAM } from "@/lib/store/constants";
import type { TeamIndex, ActionIndex, PickLabel } from "@/lib/store/types";
import { championByKey } from "@/datasets/championPreprocessed";
import { useEffect, useState } from "react";
import { clsx } from "clsx";

interface PickRowProps {
  team: TeamIndex;
  pickIndex: ActionIndex;
  label: PickLabel;
}

type VideoPhase = "hidden" | "intro" | "idle" | "outro";

function useVideosEnabled() {
  const [media] = useState(() => window.matchMedia?.("(max-width: 768px), (prefers-reduced-motion: reduce)"));
  const [enabled, setEnabled] = useState(!media?.matches);
  useEffect(() => {
    if (!media) return;
    const update = () => setEnabled(!media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [media]);
  return enabled;
}

export function PickRow({ team, pickIndex, label }: PickRowProps) {
  const teamName = team === 0 ? TEAM.BLUE : TEAM.RED;
  const teamDisplayName = team === 0 ? "Blue team" : "Red team";
  const pick = useDraftStore((state) => state.picks[team][pickIndex]);
  const action = useDraftStore((state) => {
    if (state.overridingPick?.team === team && state.overridingPick.pickIndex === pickIndex) return "override";
    if (state.isOverridingAny()) return null;
    const step = state.getCurrentStepDetails();
    if (step?.team !== teamName) return null;
    if (step.type === ACTION_TYPE.BAN) return pickIndex === 0 ? "ban" : null;
    return step.actionIndex === pickIndex ? "pick" : null;
  });
  const isPicking = action === "pick";
  const isBanning = action === "ban";
  const isBeingOverridden = action === "override";
  const selectedChampion = useDraftStore((state) => (isPicking || isBeingOverridden ? state.selectedChampion : null));
  const champName = pick ? (championByKey.get(pick)?.name ?? pick) : null;

  const showSelectedChampion = selectedChampion !== null;
  const selectedChampionName = showSelectedChampion ? (championByKey.get(selectedChampion)?.name ?? null) : null;

  const handlePickClick = () => {
    if (pick) {
      useDraftStore.getState().startPickOverride(team, pickIndex);
    }
  };

  const statusContent = (() => {
    if (isBanning) return <span className="doing">Banning...</span>;
    if (!pick && isPicking) return <span className="doing">Picking...</span>;
    if (isBeingOverridden) return <span className="doing">Overriding...</span>;
    if (pick && champName) return <span className="cName">{champName}</span>;
    return null;
  })();

  const isPendingAction = isPicking || isBanning || isBeingOverridden;
  const teamColor = isBeingOverridden ? "gold" : team === 0 ? "blue" : "red";
  const animate = useVideosEnabled();
  const pendingVideo = animate && isPendingAction;
  const [videoPhase, setVideoPhase] = useState<VideoPhase>(pendingVideo ? "intro" : "hidden");
  const [activeTeamColor, setActiveTeamColor] = useState(teamColor);

  // Keep the previous color through the outro, even after override mode ends.
  const wasPending = videoPhase === "intro" || videoPhase === "idle";
  if (!animate && videoPhase !== "hidden") {
    setVideoPhase("hidden");
  } else if (pendingVideo !== wasPending || (pendingVideo && teamColor !== activeTeamColor)) {
    if (pendingVideo) setActiveTeamColor(teamColor);
    setVideoPhase(pendingVideo ? "intro" : "outro");
  }

  const imageKey = selectedChampion ?? pick;
  const displayImageSrc = (imageKey && championByKey.get(imageKey)?.icon) || "/assets/champions/-1.png";
  const displayImageAlt = showSelectedChampion
    ? (selectedChampionName ?? selectedChampion)
    : pick
      ? `Picked champion: ${champName}`
      : "Empty pick slot";

  const renderContent = () => (
    <>
      {statusContent}
      {showSelectedChampion && selectedChampionName && <span className="cName">{selectedChampionName}</span>}
      <span>{label}</span>
    </>
  );

  const renderImageWrapper = () => {
    const image = <img src={displayImageSrc} alt={displayImageAlt} decoding="async" />;

    if (!pick) {
      return (
        <div className="pick-row-image-wrapper">
          <div>{image}</div>
        </div>
      );
    }

    return (
      <button
        type="button"
        className={clsx("pick-row-image-wrapper", "swappable")}
        onClick={handlePickClick}
        aria-label={`Override ${teamDisplayName} ${champName ?? pick}`}>
        <div>{image}</div>
      </button>
    );
  };

  return (
    <div
      className={clsx(
        "pick-row",
        isPendingAction && "pending-action",
        showSelectedChampion && "selected-champ-frame",
        isBeingOverridden && "overriding"
      )}>
      {videoPhase !== "hidden" && (
        <video
          key={`${activeTeamColor}-${videoPhase}`}
          className={clsx("pick-row-video", activeTeamColor === "gold" && "gold")}
          muted
          autoPlay
          playsInline
          loop={videoPhase === "idle"}
          aria-hidden="true"
          onEnded={() => {
            if (videoPhase === "intro") setVideoPhase("idle");
            if (videoPhase === "outro") setVideoPhase("hidden");
          }}>
          <source src={`/assets/animations/magic-action-${activeTeamColor}-${videoPhase}.webm`} type="video/webm" />
        </video>
      )}
      {team === 0 ? (
        <>
          {renderImageWrapper()}
          <div>{renderContent()}</div>
        </>
      ) : (
        <>
          <div>{renderContent()}</div>
          {renderImageWrapper()}
        </>
      )}
    </div>
  );
}
