import { useDraftStore } from "@/lib/store/draftStore";
import { championsMap, searchChampions, type Champion } from "@/datasets/championPreprocessed";
import { useEffect, useEffectEvent, useMemo } from "react";
import { clsx } from "clsx";

interface ChampionListProps {
  searchQuery: string;
  roleFilters: Array<string>;
}

export function ChampionList({ searchQuery, roleFilters }: ChampionListProps) {
  const cancelAnyOverride = useDraftStore((state) => state.cancelAnyOverride);
  const isOverridingAny = useDraftStore((state) => state.isOverridingAny());

  const roleFilterSet = useMemo(() => new Set(roleFilters), [roleFilters]);

  const displayChampions = useMemo(() => {
    const baseChampions = searchQuery.trim() ? searchChampions(searchQuery) : championsMap;
    if (roleFilterSet.size === 0) {
      return baseChampions;
    }

    return baseChampions.filter((champion) => champion.roles.some((role) => roleFilterSet.has(role)));
  }, [roleFilterSet, searchQuery]);

  const onDocumentKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape" && isOverridingAny) {
      cancelAnyOverride();
    }
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      onDocumentKeyDown(e);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      {displayChampions.map((champ, index) => (
        <ChampionButton key={champ.key} champ={champ} eager={index < 24} isOverridingAny={isOverridingAny} />
      ))}
    </>
  );
}

const handleImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  if (!img.src.endsWith("-1.png")) {
    img.src = "/assets/champions/-1.png";
  }
};

interface ChampionButtonProps {
  champ: Champion;
  eager: boolean;
  isOverridingAny: boolean;
}

function ChampionButton({ champ, eager, isOverridingAny }: ChampionButtonProps) {
  const status = useDraftStore((state) => {
    if (!state.isChampionAvailable(champ.key)) return "unavailable";
    return state.selectedChampion === champ.key ? "selected" : "available";
  });
  const isSelected = status === "selected";

  return (
    <button
      type="button"
      disabled={status === "unavailable"}
      data-champion-key={champ.key}
      onClick={() => useDraftStore.getState().selectChampion(champ.key)}
      className={clsx(isSelected && "selected", isOverridingAny && "override-mode")}
      aria-label={`${isSelected ? "Selected" : "Select"} ${champ.name}${isOverridingAny ? " (Override Mode)" : ""}`}>
      <img src={champ.icon} alt="" decoding="async" loading={eager ? "eager" : "lazy"} onError={handleImageError} />
      <span>{champ.name}</span>
    </button>
  );
}
