import { useDraftStore } from "@/lib/store/draftStore";
import type { TeamIndex, ActionIndex } from "@/lib/store/types";
import { championByKey } from "@/datasets/championPreprocessed";
import { clsx } from "clsx";

interface BanRowProps {
  team: TeamIndex;
}

export function BanRow({ team }: BanRowProps) {
  const teamBans = useDraftStore((state) => state.bans[team]);
  const startBanOverride = useDraftStore((state) => state.startBanOverride);
  const overridingBanData = useDraftStore((state) => state.getOverridingBanData());

  const teamDisplayName = team === 0 ? "Blue team" : "Red team";
  const banOrder = team === 0 ? teamBans : [...teamBans].reverse();

  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (!e.currentTarget.src.endsWith("-1.png")) e.currentTarget.src = "/assets/champions/-1.png";
  };

  const handleBanClick = (actualIndex: ActionIndex) => {
    const ban = teamBans[actualIndex];
    if (ban) {
      startBanOverride(team, actualIndex);
    }
  };

  return (
    <div className="ban-row">
      {banOrder.map((ban: string | null, i: number) => {
        const actualIndex = (team === 0 ? i : teamBans.length - 1 - i) as ActionIndex;
        const isBeingOverridden = overridingBanData?.team === team && overridingBanData?.banIndex === actualIndex;
        const champion = ban ? championByKey.get(ban) : null;
        const className = clsx("ban-slot", ban && "swappable", isBeingOverridden && "overriding");
        const image = (
          <img
            src={ban ? (champion?.icon ?? "/assets/champions/-1.png") : "/assets/ban_placeholder.svg"}
            alt={ban ? `Banned champion ${ban}` : "Empty ban slot"}
            decoding="async"
            onError={handleImageError}
          />
        );

        if (!ban) {
          return (
            <div key={`${team}-${actualIndex}`} className={className}>
              {image}
            </div>
          );
        }

        return (
          <button
            key={`${team}-${actualIndex}`}
            type="button"
            className={className}
            onClick={() => handleBanClick(actualIndex)}
            aria-label={`Override ${champion?.name ?? ban} for ${teamDisplayName}`}>
            {image}
          </button>
        );
      })}
    </div>
  );
}
