import { ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useStartWindowResize, type ResizeDirection } from "@/hooks";

interface ResizeHandle {
  direction: ResizeDirection;
  cursor: string;
  icon: typeof ArrowUpRight;
  position: string;
}

const HANDLES: ResizeHandle[] = [
  {
    direction: "NorthWest",
    cursor: "nwse-resize",
    icon: ArrowUpLeft,
    position: "top-1.5 left-1.5",
  },
  {
    direction: "NorthEast",
    cursor: "nesw-resize",
    icon: ArrowUpRight,
    position: "top-1.5 right-1.5",
  },
  {
    direction: "SouthWest",
    cursor: "nesw-resize",
    icon: ArrowDownLeft,
    position: "bottom-1.5 left-1.5",
  },
  {
    direction: "SouthEast",
    cursor: "nwse-resize",
    icon: ArrowDownRight,
    position: "bottom-1.5 right-1.5",
  },
];

/**
 * Arrow grips in the corners of the overlay. Grabbing one resizes the
 * window, the arrows show which direction it will grow in.
 */
export const WindowResizer = () => {
  const startResize = useStartWindowResize();

  return (
    <div className="pointer-events-none absolute inset-0 z-50">
      {HANDLES.map((handle) => {
        const Icon = handle.icon;
        return (
          <div
            key={handle.direction}
            data-no-drag
            title="Drag to resize"
            className={`pointer-events-auto absolute ${handle.position} flex h-4 w-4 items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-50 hover:opacity-100`}
            style={{ cursor: handle.cursor }}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void startResize(handle.direction);
            }}
          >
            <Icon className="h-3.5 w-3.5 text-foreground/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
          </div>
        );
      })}
    </div>
  );
};
