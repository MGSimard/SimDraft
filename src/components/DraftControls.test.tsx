// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { initialState, useDraftStore } from "@/lib/store/draftStore";
import { searchChampions } from "@/datasets/championPreprocessed";
import { PickRow } from "./PickRow";
import { DropdownFile } from "./DropdownFile";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useDraftStore.setState(initialState);
});

it("finds Locke and plays the active row's intro, idle and outro across draft steps", () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  expect(searchChampions("locke")).toMatchObject([{ key: "805", name: "Locke" }]);
  const { container } = render(<PickRow team={0} pickIndex={0} label="B1" />);
  function activeVideo(phase: string) {
    const video = container.querySelector("video.is-visible");
    expect(video?.querySelector("source")?.src).toContain(`blue-${phase}.webm`);
    return video!;
  }
  fireEvent.ended(activeVideo("intro"));
  activeVideo("idle");
  act(() => {
    useDraftStore.getState().selectChampion("805");
    useDraftStore.getState().lockIn();
  });
  fireEvent.ended(activeVideo("outro"));
  expect(container.querySelector("video")).toBeNull();
});

it("opens the file chooser from the menu and collapses it", () => {
  const { container } = render(<DropdownFile />);
  const chooser = vi.spyOn(container.querySelector("input")!, "click");
  const trigger = screen.getByRole("button", { name: "File" });
  fireEvent.focus(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Import" }));
  expect(chooser).toHaveBeenCalledOnce();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

it("rejects malformed JSON and lets the user retry with a valid draft", async () => {
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  const { container } = render(<DropdownFile />);
  const input = container.querySelector("input")!;
  const upload = (text: string) => fireEvent.change(input, { target: { files: [new File([text], "draft.json")] } });

  useDraftStore.getState().selectChampion("805");
  useDraftStore.getState().lockIn();
  const draft = JSON.stringify(useDraftStore.getState().exportDraft());
  useDraftStore.setState(initialState);

  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  upload("{");
  await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining("Failed to import draft")));
  error.mockRestore();
  expect(useDraftStore.getState().currentStepIndex).toBe(0);

  upload(draft);
  await waitFor(() => expect(alert).toHaveBeenCalledWith("Draft imported successfully!"));
  expect(useDraftStore.getState().bans[0][0]).toBe("805");
});
