import { useDraftStore } from "@/lib/store/draftStore";
import { ACTION_TYPE, TEAM } from "@/lib/store/constants";
import type { TeamIndex, ActionIndex, PickLabel } from "@/lib/store/types";
import { championByKey } from "@/datasets/championPreprocessed";
import { useRef, useEffect, useState } from "react";
import { clsx } from "clsx";

interface PickRowProps {
  team: TeamIndex;
  pickIndex: ActionIndex;
  label: PickLabel;
}

type VideoPhase = "hidden" | "intro" | "idle" | "outro";

export function PickRow({ team, pickIndex, label }: PickRowProps) {
  const stepDetails = useDraftStore((state) => state.getCurrentStepDetails());
  const selectedChampion = useDraftStore((state) => state.selectedChampion);
  const picks = useDraftStore((state) => state.picks);
  const startPickOverride = useDraftStore((state) => state.startPickOverride);
  const isOverridingPick = useDraftStore((state) => state.isOverridingPick());
  const overridingPickData = useDraftStore((state) => state.getOverridingPickData());
  const isOverridingAny = useDraftStore((state) => state.isOverridingAny());
  const introVideoRef = useRef<HTMLVideoElement>(null);
  const idleVideoRef = useRef<HTMLVideoElement>(null);
  const outroVideoRef = useRef<HTMLVideoElement>(null);
  const teamName = team === 0 ? TEAM.BLUE : TEAM.RED;
  const teamDisplayName = team === 0 ? "Blue team" : "Red team";
  const pick = picks[team][pickIndex];

  const isPicking =
    !isOverridingAny &&
    stepDetails?.type === ACTION_TYPE.PICK &&
    stepDetails?.actionIndex === pickIndex &&
    stepDetails?.team === teamName;

  const isBanning =
    !isOverridingAny && stepDetails?.type === ACTION_TYPE.BAN && stepDetails?.team === teamName && pickIndex === 0;

  const isBeingOverridden =
    isOverridingPick && overridingPickData?.team === team && overridingPickData?.pickIndex === pickIndex;

  const champName = pick ? (championByKey.get(pick)?.name ?? pick) : null;

  const showSelectedChampion = (isPicking || isBeingOverridden) && selectedChampion;
  const selectedChampionName = showSelectedChampion ? (championByKey.get(selectedChampion)?.name ?? null) : null;

  const handlePickClick = () => {
    if (pick) {
      startPickOverride(team, pickIndex);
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
  const [videoPhase, setVideoPhase] = useState<VideoPhase>(isPendingAction ? "intro" : "hidden");
  const [activeTeamColor, setActiveTeamColor] = useState(teamColor);

  // Keep the previous color through the outro, even after override mode ends.
  const wasPending = videoPhase === "intro" || videoPhase === "idle";
  if (isPendingAction !== wasPending) {
    if (isPendingAction) setActiveTeamColor(teamColor);
    setVideoPhase(isPendingAction ? "intro" : "outro");
  }

  const displayImageSrc = showSelectedChampion
    ? `/assets/champions/${selectedChampion}.png`
    : pick
      ? `/assets/champions/${pick}.png`
      : "/assets/champions/-1.png";

  const displayImageAlt = showSelectedChampion
    ? (selectedChampionName ?? selectedChampion)
    : pick
      ? `Picked champion: ${champName}`
      : "Empty pick slot";

  const stopVideo = (video: HTMLVideoElement | null) => {
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  };

  const playVideo = (video: HTMLVideoElement | null) => {
    if (!video) return;
    video.currentTime = 0;
    video.play().catch(() => console.warn("Video play failed"));
  };

  useEffect(() => {
    if (videoPhase === "hidden") {
      stopVideo(introVideoRef.current);
      stopVideo(idleVideoRef.current);
      stopVideo(outroVideoRef.current);
      return;
    }

    if (videoPhase === "intro") {
      stopVideo(idleVideoRef.current);
      stopVideo(outroVideoRef.current);
      playVideo(introVideoRef.current);
      return;
    }

    if (videoPhase === "idle") {
      stopVideo(introVideoRef.current);
      stopVideo(outroVideoRef.current);
      playVideo(idleVideoRef.current);
      return;
    }

    stopVideo(introVideoRef.current);
    stopVideo(idleVideoRef.current);
    playVideo(outroVideoRef.current);
  }, [videoPhase]);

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
        <>
          <video
            ref={introVideoRef}
            className={clsx("pick-row-video", videoPhase === "intro" && "is-visible")}
            muted={true}
            playsInline={true}
            loop={false}
            preload="auto"
            aria-hidden="true"
            onEnded={() => {
              if (videoPhase === "intro") setVideoPhase("idle");
            }}>
            <source src={`/assets/animations/magic-action-${activeTeamColor}-intro.webm`} type="video/webm" />
          </video>
          <video
            ref={idleVideoRef}
            className={clsx("pick-row-video", videoPhase === "idle" && "is-visible")}
            muted={true}
            playsInline={true}
            loop={true}
            preload="auto"
            aria-hidden="true">
            <source src={`/assets/animations/magic-action-${activeTeamColor}-idle.webm`} type="video/webm" />
          </video>
          <video
            ref={outroVideoRef}
            className={clsx("pick-row-video", videoPhase === "outro" && "is-visible")}
            muted={true}
            playsInline={true}
            loop={false}
            preload="auto"
            aria-hidden="true"
            onEnded={() => {
              if (videoPhase === "outro") setVideoPhase("hidden");
            }}>
            <source src={`/assets/animations/magic-action-${activeTeamColor}-outro.webm`} type="video/webm" />
          </video>
        </>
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
