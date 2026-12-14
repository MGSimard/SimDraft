import { create } from "zustand";
import { z } from "zod";
import { TEAM, ACTION_TYPE, draftOrder } from "./constants";
import { DraftSchema } from "./schemas";
import type { ActionIndex, DraftState, DraftStore, StepDetails, Team, TeamIndex } from "./types";

export const initialState: DraftState = {
  currentStepIndex: 0,
  isDraftComplete: false,
  selectedChampion: null,
  bans: [
    [null, null, null, null, null],
    [null, null, null, null, null],
  ],
  picks: [
    [null, null, null, null, null],
    [null, null, null, null, null],
  ],
  overridingPick: null,
  overridingBan: null,
};

const clearOverrides = () => ({
  overridingPick: null,
  overridingBan: null,
  selectedChampion: null,
});

function updateSlot(slots: DraftState["picks"], team: TeamIndex, index: ActionIndex, value: string | null) {
  const updated: DraftState["picks"] = [...slots];
  updated[team] = [...slots[team]];
  updated[team][index] = value;
  return updated;
}

function nextStepState(state: DraftState) {
  const currentStepIndex = state.currentStepIndex + 1;
  return { currentStepIndex, isDraftComplete: currentStepIndex >= draftOrder.length };
}

function updateStep(state: DraftState, step: StepDetails, value: string | null) {
  const team = teamToIndex(step.team);
  return step.type === ACTION_TYPE.BAN
    ? { bans: updateSlot(state.bans, team, step.actionIndex, value) }
    : { picks: updateSlot(state.picks, team, step.actionIndex, value) };
}

const teamToIndex = (team: Team): TeamIndex => (team === TEAM.BLUE ? 0 : 1);

const indexToTeam = (index: TeamIndex): Team => (index === 0 ? TEAM.BLUE : TEAM.RED);

const filterNonNullChampions = (champion: string | null): champion is string => champion !== null;

type PostLockCallback = () => void;

export const useDraftStore = create<DraftStore>()((set, get) => {
  let availabilityCache:
    | {
        bans: DraftState["bans"];
        picks: DraftState["picks"];
        unavailable: Set<string>;
      }
    | undefined;
  let postLockCallbacks: Array<PostLockCallback> = [];
  return {
    ...initialState,
    registerPostLockCallback: (callback: PostLockCallback) => {
      postLockCallbacks.push(callback);
      return () => {
        postLockCallbacks = postLockCallbacks.filter((cb) => cb !== callback);
      };
    },

    selectChampion: (championKey: string) => {
      const state = get();
      if (state.overridingPick) {
        get().completePickOverride(championKey);
        return;
      }
      if (state.overridingBan) {
        get().completeBanOverride(championKey);
        return;
      }
      if (state.selectedChampion === championKey || !state.isChampionAvailable(championKey)) {
        return;
      }
      set({ selectedChampion: championKey });
    },

    lockIn: () => {
      const state = get();
      const step = state.getCurrentStepDetails();
      if (!step || !state.selectedChampion) return;
      const next = nextStepState(state);
      set({
        ...updateStep(state, step, state.selectedChampion),
        selectedChampion: null,
        ...next,
      });

      if (!next.isDraftComplete && postLockCallbacks.length) {
        requestAnimationFrame(() => {
          postLockCallbacks.forEach((callback) => {
            try {
              callback();
            } catch (error) {
              console.error("Error in post-lock callback:", error);
            }
          });
        });
      }
    },

    nextStep: () => {
      set((state) => (state.isDraftComplete ? state : nextStepState(state)));
    },

    undoStep: () => {
      const state = get();
      const currentStepIndex = state.currentStepIndex - 1;
      const step = draftOrder[currentStepIndex];
      if (!step) return;
      set({
        ...updateStep(state, step, null),
        currentStepIndex,
        isDraftComplete: false,
        ...clearOverrides(),
      });
    },

    reset: () => {
      set(initialState);
    },

    getCurrentStepDetails: () => {
      const state = get();
      return state.isDraftComplete ? null : (draftOrder[state.currentStepIndex] ?? null);
    },

    getAllBannedChampions: () => {
      const state = get();
      return [...state.bans[0], ...state.bans[1]].filter(filterNonNullChampions);
    },

    getAllPickedChampions: () => {
      const state = get();
      return [...state.picks[0], ...state.picks[1]].filter(filterNonNullChampions);
    },

    getUnavailableChampions: () => {
      const state = get();
      const { bans, picks } = state;
      // Draft edits replace the affected array, while selection and override mode leave both intact.
      if (availabilityCache?.bans === bans && availabilityCache.picks === picks) {
        return availabilityCache.unavailable;
      }
      const unavailable = new Set([...state.getAllBannedChampions(), ...state.getAllPickedChampions()]);
      availabilityCache = { bans, picks, unavailable };
      return unavailable;
    },

    isChampionAvailable: (championKey: string) => {
      const state = get();
      if (state.isDraftComplete && !state.overridingPick && !state.overridingBan) return false;
      const unavailableChampions = state.getUnavailableChampions();
      return !unavailableChampions.has(championKey);
    },

    getCurrentTeam: () => {
      const currentStep = get().getCurrentStepDetails();
      if (!currentStep) return null;
      return teamToIndex(currentStep.team);
    },

    getCurrentActionType: () => {
      const currentStep = get().getCurrentStepDetails();
      return currentStep?.type || null;
    },

    getTeamBans: (teamIndex: TeamIndex) => {
      const state = get();
      return state.bans[teamIndex].filter(filterNonNullChampions);
    },

    getTeamPicks: (teamIndex: TeamIndex) => {
      const state = get();
      return state.picks[teamIndex].filter(filterNonNullChampions);
    },

    getCurrentStepInfo: () => {
      const state = get();
      const stepDetails = state.getCurrentStepDetails();
      return {
        stepDetails,
        currentTeam: stepDetails ? teamToIndex(stepDetails.team) : null,
        actionType: stepDetails?.type || null,
        isDraftComplete: state.isDraftComplete,
      };
    },

    getPickRowState: (team: TeamIndex, pickIndex: ActionIndex) => {
      const state = get();
      const stepInfo = state.getCurrentStepInfo();
      const teamName = indexToTeam(team);
      const isPicking =
        stepInfo.stepDetails?.type === ACTION_TYPE.PICK &&
        stepInfo.stepDetails?.actionIndex === pickIndex &&
        stepInfo.stepDetails?.team === teamName;
      const pick = state.picks[team][pickIndex] || null;
      return { isPicking, pick };
    },

    startPickOverride: (team: TeamIndex, pickIndex: ActionIndex) => {
      const state = get();
      if (state.overridingPick) {
        const { team: overridingTeam, pickIndex: overridingPickIndex } = state.overridingPick;
        if (overridingTeam === team && overridingPickIndex === pickIndex) {
          get().cancelPickOverride();
          return;
        }
        if (state.picks[team][pickIndex] !== null) {
          get().swapPicks(overridingTeam, overridingPickIndex, team, pickIndex);
          return;
        }
      }
      if (state.overridingBan) {
        const { team: overridingTeam, banIndex: overridingBanIndex } = state.overridingBan;
        if (state.picks[team][pickIndex] !== null) {
          get().swapBetweenTypes(overridingTeam, overridingBanIndex, team, pickIndex, "ban-to-pick");
          return;
        }
      }

      // Only allow override if there's already a pick in that slot
      if (state.picks[team][pickIndex] !== null) {
        set({
          overridingPick: { team, pickIndex },
          overridingBan: null, // Cancel any ban override
          selectedChampion: null,
        });
      }
    },

    completePickOverride: (championKey: string) => {
      set((state) => {
        if (!state.overridingPick) {
          return state;
        }
        const { team, pickIndex } = state.overridingPick;
        const championBeingReplaced = state.picks[team][pickIndex];
        const canOverride = state.isChampionAvailable(championKey) || championKey === championBeingReplaced;
        if (!canOverride) {
          return state;
        }
        const newPicks = updateSlot(state.picks, team, pickIndex, championKey);
        return {
          picks: newPicks,
          overridingPick: null,
          selectedChampion: null,
        };
      });
    },

    cancelPickOverride: () => {
      set({
        overridingPick: null,
        selectedChampion: null,
      });
    },

    isOverridingPick: () => get().overridingPick !== null,
    getOverridingPickData: () => get().overridingPick,

    startBanOverride: (team: TeamIndex, banIndex: ActionIndex) => {
      const state = get();
      if (state.overridingBan) {
        const { team: overridingTeam, banIndex: overridingBanIndex } = state.overridingBan;
        if (overridingTeam === team && overridingBanIndex === banIndex) {
          get().cancelBanOverride();
          return;
        }
        if (state.bans[team][banIndex] !== null) {
          get().swapBans(overridingTeam, overridingBanIndex, team, banIndex);
          return;
        }
      }
      if (state.overridingPick) {
        const { team: overridingTeam, pickIndex: overridingPickIndex } = state.overridingPick;
        if (state.bans[team][banIndex] !== null) {
          get().swapBetweenTypes(overridingTeam, overridingPickIndex, team, banIndex, "pick-to-ban");
          return;
        }
      }
      if (state.bans[team][banIndex] !== null) {
        set({
          overridingBan: { team, banIndex },
          overridingPick: null,
          selectedChampion: null,
        });
      }
    },

    completeBanOverride: (championKey: string) => {
      set((state) => {
        if (!state.overridingBan) {
          return state;
        }
        const { team, banIndex } = state.overridingBan;
        const championBeingReplaced = state.bans[team][banIndex];
        const canOverride = state.isChampionAvailable(championKey) || championKey === championBeingReplaced;
        if (!canOverride) {
          return state;
        }
        const newBans = updateSlot(state.bans, team, banIndex, championKey);
        return {
          bans: newBans,
          overridingBan: null,
          selectedChampion: null,
        };
      });
    },

    cancelBanOverride: () => {
      set({
        overridingBan: null,
        selectedChampion: null,
      });
    },

    cancelAnyOverride: () => {
      set(clearOverrides());
    },

    isOverridingBan: () => get().overridingBan !== null,
    getOverridingBanData: () => get().overridingBan,

    isOverridingAny: () => {
      const state = get();
      return state.overridingPick !== null || state.overridingBan !== null;
    },

    exportDraft: () => {
      const state = get();
      return {
        version: "1.0",
        timestamp: new Date().toISOString(),
        appName: "SimDraft",
        currentStepIndex: state.currentStepIndex,
        isDraftComplete: state.isDraftComplete,
        bans: state.bans,
        picks: state.picks,
      };
    },

    importDraft: (data: unknown) => {
      try {
        const validatedData = DraftSchema.parse(data);
        set({
          currentStepIndex: validatedData.currentStepIndex,
          isDraftComplete: validatedData.isDraftComplete,
          bans: validatedData.bans,
          picks: validatedData.picks,
          ...clearOverrides(),
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          const errorMessages = error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join(", ");
          throw new Error(`Invalid draft file: ${errorMessages}`);
        }
        throw new Error("Invalid draft file format");
      }
    },

    swapPicks: (team1: TeamIndex, pickIndex1: ActionIndex, team2: TeamIndex, pickIndex2: ActionIndex) => {
      set((state) => {
        const newPicks: DraftState["picks"] = [[...state.picks[0]], [...state.picks[1]]];
        const temp = newPicks[team1][pickIndex1];
        newPicks[team1][pickIndex1] = newPicks[team2][pickIndex2];
        newPicks[team2][pickIndex2] = temp;
        return {
          picks: newPicks,
          ...clearOverrides(),
        };
      });
    },

    swapBans: (team1: TeamIndex, banIndex1: ActionIndex, team2: TeamIndex, banIndex2: ActionIndex) => {
      set((state) => {
        const newBans: DraftState["bans"] = [[...state.bans[0]], [...state.bans[1]]];
        const temp = newBans[team1][banIndex1];
        newBans[team1][banIndex1] = newBans[team2][banIndex2];
        newBans[team2][banIndex2] = temp;
        return {
          bans: newBans,
          ...clearOverrides(),
        };
      });
    },

    swapBetweenTypes: (
      team1: TeamIndex,
      index1: ActionIndex,
      team2: TeamIndex,
      index2: ActionIndex,
      direction: "ban-to-pick" | "pick-to-ban"
    ) => {
      set((state) => {
        const newBans: DraftState["bans"] = [[...state.bans[0]], [...state.bans[1]]];
        const newPicks: DraftState["picks"] = [[...state.picks[0]], [...state.picks[1]]];
        if (direction === "ban-to-pick") {
          const temp = newBans[team1][index1];
          newBans[team1][index1] = newPicks[team2][index2];
          newPicks[team2][index2] = temp;
        } else {
          const temp = newPicks[team1][index1];
          newPicks[team1][index1] = newBans[team2][index2];
          newBans[team2][index2] = temp;
        }
        return {
          bans: newBans,
          picks: newPicks,
          ...clearOverrides(),
        };
      });
    },
  };
});
