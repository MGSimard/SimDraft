// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { initialState, useDraftStore } from "@/lib/store/draftStore";
import { searchChampions } from "@/datasets/championPreprocessed";
import { PickRow } from "./PickRow";
import { DropdownFile } from "./DropdownFile";
import { ChampionList } from "./ChampionList";
import { ScrollContainer } from "./ScrollContainer";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useDraftStore.setState(initialState);
});

it("updates champion selection and availability through a ban, override and undo", () => {
  render(<ChampionList searchQuery="" roleFilters={[]} />);
  const first = screen.getByLabelText("Select Aatrox") as HTMLButtonElement;
  const second = screen.getByLabelText("Select Ahri") as HTMLButtonElement;
  const store = useDraftStore.getState();

  fireEvent.click(first);
  expect(first.getAttribute("aria-label")).toBe("Selected Aatrox");
  fireEvent.click(second);
  expect(first.getAttribute("aria-label")).toBe("Select Aatrox");
  expect(second.getAttribute("aria-label")).toBe("Selected Ahri");
  act(() => store.lockIn());
  expect(second.disabled).toBe(true);

  const unavailable = store.getUnavailableChampions();
  act(() => store.startBanOverride(0, 0));
  expect(store.getUnavailableChampions()).toBe(unavailable);
  expect(first.getAttribute("aria-label")).toBe("Select Aatrox (Override Mode)");
  fireEvent.click(first);
  expect(first.disabled).toBe(true);
  expect(second.disabled).toBe(false);
  act(() => store.undoStep());
  expect(first.disabled).toBe(false);
});

it("keeps the active row without mounting hidden or reduced-motion video", () => {
  const media = Object.assign(new EventTarget(), { matches: true });
  const matchMedia = vi.fn<(query: string) => typeof media>(() => media);
  vi.stubGlobal("matchMedia", matchMedia);
  const { container } = render(<PickRow team={0} pickIndex={0} label="B1" />);
  expect(matchMedia).toHaveBeenCalledWith("(max-width: 768px), (prefers-reduced-motion: reduce)");
  expect(container.querySelector("video")).toBeNull();
  expect(screen.getByText("Banning...")).toBeDefined();
  for (const matches of [false, true]) {
    media.matches = matches;
    act(() => {
      media.dispatchEvent(new Event("change"));
    });
    expect(container.querySelectorAll("video")).toHaveLength(matches ? 0 : 2);
  }
});

it("updates the scrollbar on scroll and hides it when filtering removes overflow", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  const { container, rerender } = render(<ScrollContainer>{null}</ScrollContainer>);
  const viewport = container.querySelector("#champion-list")!;
  const track = container.querySelector<HTMLElement>("#scrollbar-track")!;
  Object.defineProperties(viewport, {
    clientHeight: { value: 200 },
    scrollHeight: { get: () => viewport.childElementCount * 600 },
  });
  rerender(
    <ScrollContainer>
      <button>Champion</button>
    </ScrollContainer>
  );
  await waitFor(() => expect(track.hidden).toBe(false));
  viewport.scrollTop = 200;
  fireEvent.scroll(viewport);
  await waitFor(() => expect(track.getAttribute("aria-valuenow")).toBe("50"));
  rerender(<ScrollContainer>{null}</ScrollContainer>);
  await waitFor(() => expect(track.hidden).toBe(true));
});

it("finds Locke and plays the active row's intro, idle and outro across draft steps", () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  expect(searchChampions("locke")).toMatchObject([{ key: "805", name: "Locke" }]);
  const { container } = render(<PickRow team={0} pickIndex={0} label="B1" />);
  function video(phase: string) {
    return container.querySelector<HTMLSourceElement>(`source[src$="blue-${phase}.webm"]`)!
      .parentElement as HTMLVideoElement;
  }
  const intro = video("intro");
  const idle = video("idle");
  expect(intro.autoplay).toBe(true);
  expect(idle.loop).toBe(true);
  expect(idle.preload).toBe("auto");
  let presentFrame!: VideoFrameRequestCallback;
  Object.assign(idle, {
    requestVideoFrameCallback(callback: VideoFrameRequestCallback) {
      presentFrame = callback;
      return 1;
    },
    cancelVideoFrameCallback() {},
  });
  fireEvent.ended(intro);
  fireEvent.playing(idle);
  expect(intro.isConnected).toBe(true);
  expect(intro.style.opacity).toBe("1");
  expect(idle.style.opacity).toBe("0");
  act(() => presentFrame(0, {} as VideoFrameCallbackMetadata));
  expect(intro.isConnected).toBe(false);
  expect(idle.style.opacity).toBe("1");
  expect(container.querySelectorAll("video")).toHaveLength(1);
  act(() => {
    useDraftStore.getState().selectChampion("805");
    useDraftStore.getState().lockIn();
  });
  const outro = video("outro");
  expect(idle.isConnected).toBe(true);
  fireEvent.playing(outro);
  expect(idle.isConnected).toBe(false);
  expect(outro.style.opacity).toBe("1");
  fireEvent.ended(outro);
  expect(container.querySelector("video")).toBeNull();
});

it("restarts the intro if undo interrupts a buffering outro", () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  const { container } = render(<PickRow team={0} pickIndex={0} label="B1" />);
  const store = useDraftStore.getState();
  const intro = container.querySelector("video")!;
  fireEvent.ended(intro);
  act(() => {
    store.selectChampion("805");
    store.lockIn();
  });
  const outro = container.querySelector('source[src$="blue-outro.webm"]')!.parentElement!;
  act(() => store.undoStep());
  fireEvent.playing(outro);
  expect(intro.isConnected).toBe(false);
  expect(outro.isConnected).toBe(false);
  expect(container.querySelector("video")?.style.opacity).toBe("1");
  expect(container.querySelector("video source")?.getAttribute("src")).toContain("blue-intro.webm");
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
