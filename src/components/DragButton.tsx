import { GripVerticalIcon } from "lucide-react";
import { Button } from "@/components";
import { useStartWindowDrag } from "@/hooks";

export const DragButton = () => {
  const startDrag = useStartWindowDrag();

  return (
    <Button
      variant="ghost"
      size="icon"
      title="Drag to move the overlay"
      data-no-drag
      className="-ml-[2px] w-fit cursor-grab opacity-60 transition-opacity hover:bg-transparent hover:opacity-100 active:cursor-grabbing"
      onMouseDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        startDrag();
      }}
    >
      <GripVerticalIcon className="h-4 w-4" />
    </Button>
  );
};
