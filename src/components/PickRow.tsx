import { useDraftStore } from "@/lib/store/draftStore";
import { ACTION_TYPE, TEAM } from "@/lib/store/constants";
import type { TeamIndex, ActionIndex, PickLabel } from "@/lib/store/types";
import { championByKey } from "@/datasets/championPreprocessed";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { clsx } from "clsx";

interface PickRowProps {
  team: TeamIndex;
  pickIndex: ActionIndex;
  label: PickLabel;
}

type VideoPhase = "hidden" | "intro" | "idle" | "outro";
type Clip = Exclude<VideoPhase, "hidden">;

function RowVideo({ color, phase, onEnded }: { color: string; phase: Clip; onEnded: () => void }) {
  const [visible, setVisible] = useState(phase);
  const incoming = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    const video = incoming.current;
    if (!video || phase === visible) return;

    // Keep the previous frame on screen while the next clip buffers and decodes.
    const reveal = () => setVisible(phase);
    const frame = video.requestVideoFrameCallback?.(reveal);
    if (frame === undefined) video.addEventListener("playing", reveal, { once: true });
    void video.play().catch((error: DOMException) => {
      if (error.name !== "AbortError") console.warn("Could not play draft animation", error);
    });
    return () => {
      if (frame !== undefined) video.cancelVideoFrameCallback(frame);
      video.removeEventListener("playing", reveal);
    };
  }, [phase, visible]);

  // Warm the loop during the intro. Once it is visible, only the loop stays mounted.
  const clips: Array<Clip> = phase === "intro" ? ["intro", "idle"] : visible === phase ? [phase] : [visible, phase];
  return clips.map((clip) => (
    <video
      key={clip}
      ref={clip === phase ? incoming : null}
      className={clsx("pick-row-video", color === "gold" && "gold")}
      style={{ opacity: clip === visible ? 1 : 0 }}
      muted
      autoPlay={clip === "intro"}
      preload="auto"
      playsInline
      loop={clip === "idle"}
      aria-hidden="true"
      onEnded={clip === phase ? onEnded : undefined}>
      <source src={`/assets/animations/magic-action-${color}-${clip}.webm`} type="video/webm" />
    </video>
  ));
}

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
  const [animation, setAnimation] = useState({ color: teamColor, run: 0 });

  // Keep the previous color through the outro, even after override mode ends.
  const wasPending = videoPhase === "intro" || videoPhase === "idle";
  if (!animate && videoPhase !== "hidden") {
    setVideoPhase("hidden");
  } else if (pendingVideo !== wasPending || (pendingVideo && teamColor !== animation.color)) {
    // Undo can reactivate a row before its previous outro has presented a frame.
    if (pendingVideo) setAnimation({ color: teamColor, run: animation.run + 1 });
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
        <RowVideo
          key={animation.run}
          phase={videoPhase}
          color={animation.color}
          onEnded={() => {
            if (videoPhase === "intro") setVideoPhase("idle");
            if (videoPhase === "outro") setVideoPhase("hidden");
          }}
        />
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
