import { useRef, useLayoutEffect, useCallback, useImperativeHandle, forwardRef } from "react";

interface ScrollContainerProps {
  children: React.ReactNode;
}

export interface ScrollContainerRef {
  scrollToTop: () => void;
  focusFirstAvailableChampion: () => void;
}

export const ScrollContainer = forwardRef<ScrollContainerRef, ScrollContainerProps>(({ children }, ref) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!viewport || !track || !thumb) return;

    const touch = window.matchMedia("(pointer: coarse)").matches;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let maxScroll = 0;
    let maxThumbMove = 0;

    // Only resize and filtering change the scroll range. Scrolling just moves the thumb.
    const positionThumb = () => {
      frame = 0;
      const ratio = maxScroll > 0 ? Math.max(0, Math.min(1, viewport.scrollTop / maxScroll)) : 0;
      thumb.style.transform = `translateY(${ratio * maxThumbMove}px)`;
      track.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    };
    const measure = () => {
      const { clientHeight, scrollHeight } = viewport;
      maxScroll = scrollHeight - clientHeight;
      track.hidden = maxScroll <= 0 || (touch && !hideTimer);
      if (maxScroll <= 0) return;
      const height = Math.min(clientHeight, Math.max(clientHeight ** 2 / scrollHeight, 40));
      maxThumbMove = clientHeight - height;
      thumb.style.height = `${height}px`;
      cancelAnimationFrame(frame);
      positionThumb();
    };
    const handleScroll = () => {
      if (touch && maxScroll > 0) {
        track.hidden = false;
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          hideTimer = undefined;
          track.hidden = true;
        }, 1000);
      }
      if (!frame) frame = requestAnimationFrame(positionThumb);
    };
    measure();
    viewport.addEventListener("scroll", handleScroll, { passive: true });
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(viewport);
    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(viewport, { childList: true });

    let isDragging = false;
    let initialOffset = 0;
    const pointerEventOptions = { capture: true };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.target !== thumb) return;
      e.preventDefault();
      e.stopPropagation();
      isDragging = true;
      const thumbRect = thumb.getBoundingClientRect();
      initialOffset = e.clientY - thumbRect.top;
      document.addEventListener("pointermove", handlePointerMove, pointerEventOptions);
      document.addEventListener("pointerup", handlePointerUp, pointerEventOptions);
      document.addEventListener("pointercancel", handlePointerUp, pointerEventOptions);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      e.preventDefault();
      e.stopPropagation();
      const trackRect = track.getBoundingClientRect();
      let newThumbTop = e.clientY - trackRect.top - initialOffset;
      newThumbTop = Math.max(0, Math.min(newThumbTop, maxThumbMove));
      const scrollRatio = maxThumbMove > 0 ? newThumbTop / maxThumbMove : 0;
      const newScrollTop = scrollRatio * maxScroll;
      viewport.scrollTop = newScrollTop;
    };

    const handlePointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      document.removeEventListener("pointermove", handlePointerMove, pointerEventOptions);
      document.removeEventListener("pointerup", handlePointerUp, pointerEventOptions);
      document.removeEventListener("pointercancel", handlePointerUp, pointerEventOptions);
    };
    thumb.addEventListener("pointerdown", handlePointerDown);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(hideTimer);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      viewport.removeEventListener("scroll", handleScroll);
      thumb.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointermove", handlePointerMove, pointerEventOptions);
      document.removeEventListener("pointerup", handlePointerUp, pointerEventOptions);
      document.removeEventListener("pointercancel", handlePointerUp, pointerEventOptions);
    };
  }, []);

  const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === thumbRef.current) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const track = e.currentTarget;
    const trackRect = track.getBoundingClientRect();
    const clickY = e.clientY - trackRect.top;
    const thumbHeight = thumbRef.current?.offsetHeight ?? 0;
    const thumbCenter = thumbHeight / 2;
    const maxThumbMove = trackRect.height - thumbHeight;
    let newThumbTop = clickY - thumbCenter;
    newThumbTop = Math.max(0, Math.min(newThumbTop, maxThumbMove));
    const { scrollHeight, clientHeight } = viewport;
    const maxScroll = scrollHeight - clientHeight;
    const scrollRatio = maxThumbMove > 0 ? newThumbTop / maxThumbMove : 0;
    const newScrollTop = scrollRatio * maxScroll;
    viewport.scrollTop = newScrollTop;
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const { clientHeight, scrollHeight } = viewport;
    let handled = true;

    switch (e.key) {
      case "ArrowDown":
        viewport.scrollTop += 40;
        break;
      case "ArrowUp":
        viewport.scrollTop -= 40;
        break;
      case "PageDown":
        viewport.scrollTop += clientHeight * 0.9;
        break;
      case "PageUp":
        viewport.scrollTop -= clientHeight * 0.9;
        break;
      case " ":
        if (!e.shiftKey) {
          viewport.scrollTop += clientHeight * 0.9;
        } else {
          viewport.scrollTop -= clientHeight * 0.9;
        }
        break;
      case "Home":
        viewport.scrollTop = 0;
        break;
      case "End":
        viewport.scrollTop = scrollHeight;
        break;
      default:
        handled = false;
    }

    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const scrollToTop = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport) {
      viewport.scrollTop = 0;
    }
  }, []);

  const focusFirstAvailableChampion = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport) {
      const firstAvailableButton = viewport.querySelector("button:not([disabled])") as HTMLButtonElement;
      if (firstAvailableButton) {
        firstAvailableButton.focus();
      }
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      scrollToTop,
      focusFirstAvailableChampion,
    }),
    [scrollToTop, focusFirstAvailableChampion]
  );

  return (
    <div id="scrollbar-container">
      <div id="champion-list" ref={viewportRef}>
        {children}
      </div>
      <div
        id="scrollbar-track"
        ref={trackRef}
        onClick={handleTrackClick}
        role="scrollbar"
        aria-controls="champion-list"
        aria-orientation="vertical"
        aria-valuenow={0}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Champion list scrollbar"
        tabIndex={0}
        onKeyDown={handleKeyDown}>
        <div id="scrollbar-thumb" ref={thumbRef} />
      </div>
    </div>
  );
});
