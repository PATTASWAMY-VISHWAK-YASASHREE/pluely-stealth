import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/window";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useCallback, useEffect } from "react";

/** Direction of the native resize drag, mirrors the Tauri window API. */
export type ResizeDirection =
  | "East"
  | "North"
  | "NorthEast"
  | "NorthWest"
  | "South"
  | "SouthEast"
  | "SouthWest"
  | "West";

/** Height used while a popover (AI response, history, ...) is open. */
const EXPANDED_HEIGHT = 600;
/** Smallest height the overlay can be collapsed to. */
const MIN_HEIGHT = 54;
/** Bounds for a size that makes sense, anything outside is bogus. */
const MIN_WIDTH = 320;
const MAX_WIDTH = 3840;
const MAX_HEIGHT = 2160;
/** The size the overlay starts with. */
const DEFAULT_WIDTH = 600;
const DEFAULT_HEIGHT = 54;

const STORAGE_HEIGHT = "pluely-window-height";
const STORAGE_WIDTH = "pluely-window-width";
const STORAGE_POSITION = "pluely-window-position";

/** Elements that keep their own behaviour instead of dragging the window. */
const DRAG_EXCLUDED_SELECTOR = [
  "button",
  "a",
  "input",
  "textarea",
  "select",
  "label",
  "[role='button']",
  "[role='switch']",
  "[role='slider']",
  "[role='tab']",
  "[role='menuitem']",
  "[contenteditable='true']",
  "[data-no-drag]",
  "[data-radix-popper-content-wrapper]",
].join(", ");

/**
 * Windows parks a hidden/minimized window at roughly -32000. Such a position
 * must never be stored or restored, otherwise the overlay ends up off screen.
 */
const isUsablePosition = (x: number, y: number): boolean => {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return false;
  }
  return x > -1000 && y > -1000 && x < 100000 && y < 100000;
};

/**
 * A transient or bogus size (for example while the window is being created)
 * must never be stored or restored.
 */
const isUsableSize = (width: number, height: number): boolean => {
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return false;
  }
  return (
    width >= MIN_WIDTH &&
    width <= MAX_WIDTH &&
    height >= MIN_HEIGHT &&
    height <= MAX_HEIGHT
  );
};

const isMainWindow = (): boolean => {
  try {
    return getCurrentWebviewWindow().label === "main";
  } catch {
    return false;
  }
};

// Helper function to check if any popover is open in the DOM
const isAnyPopoverOpen = (): boolean => {
  const popoverContents = document.querySelectorAll(
    "[data-radix-popper-content-wrapper]"
  );
  return popoverContents.length > 0;
};

let userHeight = MIN_HEIGHT;
let userWidth = 600;
let lastKnownHeight = MIN_HEIGHT;
let scaleFactor = 1;
let initialised = false;
/**
 * Timestamp until which resize events are considered to be caused by the app
 * itself instead of the user dragging the window edge.
 */
let programmaticUntil = 0;

const markProgrammatic = () => {
  programmaticUntil = Date.now() + 400;
};

const readNumber = (key: string): number | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const value = parseInt(raw, 10);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
};

const writeNumber = (key: string, value: number) => {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Storage is optional, ignore failures.
  }
};

/**
 * The card is sized with this custom property so it keeps the height the user
 * picked while the window is temporarily grown for a popover.
 */
const applyUserHeight = () => {
  document.documentElement.style.setProperty(
    "--pluely-window-height",
    `${userHeight}px`
  );
};

const setWindowHeight = async (height: number) => {
  const window = getCurrentWebviewWindow();
  const inner = await window.innerSize();
  const width = inner.width / scaleFactor;

  markProgrammatic();
  await window.setSize(new LogicalSize(width, height));
  lastKnownHeight = height;
};

const collapseToUserHeight = async () => {
  if (Math.abs(lastKnownHeight - userHeight) < 1) {
    return;
  }
  await setWindowHeight(userHeight);
};

const initialise = async () => {
  if (initialised || !isMainWindow()) {
    return;
  }
  initialised = true;

  const window = getCurrentWebviewWindow();
  scaleFactor = await window.scaleFactor();

  const storedHeight = readNumber(STORAGE_HEIGHT);
  const storedWidth = readNumber(STORAGE_WIDTH);
  if (storedHeight && storedHeight >= MIN_HEIGHT) {
    userHeight = storedHeight;
  }
  if (storedWidth && storedWidth >= MIN_WIDTH) {
    userWidth = storedWidth;
  }
  applyUserHeight();

  const inner = await window.innerSize();
  const currentWidth = inner.width / scaleFactor;
  const currentHeight = inner.height / scaleFactor;
  lastKnownHeight = currentHeight;

  // Restore the size the user picked on a previous run.
  const targetWidth = storedWidth ?? currentWidth;
  const targetHeight = storedHeight ?? currentHeight;
  if (
    isUsableSize(targetWidth, targetHeight) &&
    (Math.abs(currentWidth - targetWidth) > 1 ||
      Math.abs(currentHeight - targetHeight) > 1)
  ) {
    markProgrammatic();
    await window.setSize(new LogicalSize(targetWidth, targetHeight));
    lastKnownHeight = targetHeight;
  } else if (!isUsableSize(targetWidth, targetHeight)) {
    localStorage.removeItem(STORAGE_WIDTH);
    localStorage.removeItem(STORAGE_HEIGHT);
  }

  // The window ended up in a bogus size, fall back to the default one.
  if (!isUsableSize(currentWidth, currentHeight)) {
    markProgrammatic();
    await window.setSize(new LogicalSize(DEFAULT_WIDTH, DEFAULT_HEIGHT));
    userWidth = DEFAULT_WIDTH;
    userHeight = DEFAULT_HEIGHT;
    lastKnownHeight = DEFAULT_HEIGHT;
    applyUserHeight();
  }

  // Restore the position the user dragged the window to.
  try {
    const storedPosition = localStorage.getItem(STORAGE_POSITION);
    if (storedPosition) {
      const { x, y } = JSON.parse(storedPosition);
      if (isUsablePosition(x, y)) {
        await window.setPosition(new PhysicalPosition(x, y));
      } else {
        localStorage.removeItem(STORAGE_POSITION);
      }
    }
  } catch {
    // Ignore malformed positions.
  }

  await window.onResized(({ payload }) => {
    const height = Math.round(payload.height / scaleFactor);
    const width = Math.round(payload.width / scaleFactor);
    lastKnownHeight = height;

    // Resizes the app triggered itself must not overwrite the size the user
    // picked, otherwise the overlay jumps around whenever a popover opens.
    if (Date.now() < programmaticUntil) {
      return;
    }

    // Ignore transient or bogus sizes.
    if (!isUsableSize(width, height)) {
      return;
    }

    // The user resized the window by hand, remember the new size.
    userWidth = width;
    userHeight = Math.max(MIN_HEIGHT, height);
    applyUserHeight();
    writeNumber(STORAGE_WIDTH, userWidth);
    writeNumber(STORAGE_HEIGHT, userHeight);
  });

  await window.onMoved(({ payload }) => {
    // Ignore the off screen position Windows uses for hidden windows.
    if (!isUsablePosition(payload.x, payload.y)) {
      return;
    }
    try {
      localStorage.setItem(
        STORAGE_POSITION,
        JSON.stringify({ x: payload.x, y: payload.y })
      );
    } catch {
      // Storage is optional, ignore failures.
    }
  });

  // Collapse back to the user's height once a popover closes.
  const observer = new MutationObserver(() => {
    if (!isAnyPopoverOpen()) {
      void collapseToUserHeight();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-state"],
  });
};

export const useWindowResize = () => {
  const resizeWindow = useCallback(async (expanded: boolean) => {
    try {
      if (!isMainWindow()) {
        return;
      }

      if (!expanded && isAnyPopoverOpen()) {
        return;
      }

      await initialise();

      const target = expanded
        ? Math.max(EXPANDED_HEIGHT, userHeight)
        : userHeight;

      if (Math.abs(lastKnownHeight - target) < 1) {
        return;
      }

      await setWindowHeight(target);
    } catch (error) {
      console.error("Failed to resize window:", error);
    }
  }, []);

  useEffect(() => {
    void initialise();
  }, []);

  return { resizeWindow };
};

/**
 * Makes the whole overlay draggable. Every element that needs its own
 * behaviour (buttons, inputs, resize grips, ...) opts out via
 * `data-no-drag` or by being a native control.
 */
export const useWindowDrag = (enabled: boolean = true) => {
  useEffect(() => {
    if (!enabled || !isMainWindow()) {
      return;
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (!target || target.closest(DRAG_EXCLUDED_SELECTOR)) {
        return;
      }

      event.preventDefault();
      void getCurrentWebviewWindow().startDragging();
    };

    document.addEventListener("mousedown", handleMouseDown, true);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown, true);
    };
  }, [enabled]);
};

/** Starts a native window drag, used by the dedicated drag handle. */
export const useStartWindowDrag = () => {
  return useCallback(() => {
    if (!isMainWindow()) {
      return;
    }
    void getCurrentWebviewWindow().startDragging();
  }, []);
};

/** Starts a native resize drag for one of the window edges or corners. */
export const useStartWindowResize = () => {
  return useCallback(async (direction: ResizeDirection) => {
    if (!isMainWindow()) {
      return;
    }
    try {
      await getCurrentWebviewWindow().startResizeDragging(direction);
    } catch (error) {
      console.error("Failed to resize window:", error);
    }
  }, []);
};

interface UseWindowFocusOptions {
  onFocusLost?: () => void;
  onFocusGained?: () => void;
}

export const useWindowFocus = ({
  onFocusLost,
  onFocusGained,
}: UseWindowFocusOptions = {}) => {
  const handleFocusChange = useCallback(
    async (focused: boolean) => {
      if (focused && onFocusGained) {
        onFocusGained();
      } else if (!focused && onFocusLost) {
        onFocusLost();
      }
    },
    [onFocusLost, onFocusGained]
  );

  useEffect(() => {
    let unlisten: (() => void) | null = null;

    const setupFocusListener = async () => {
      try {
        const window = getCurrentWebviewWindow();

        // Listen to focus change events
        unlisten = await window.onFocusChanged(({ payload: focused }) => {
          handleFocusChange(focused);
        });
      } catch (error) {
        console.error("Failed to setup focus listener:", error);
      }
    };

    setupFocusListener();

    // Cleanup
    return () => {
      if (unlisten) {
        unlisten();
      }
    };
  }, [handleFocusChange]);
};
