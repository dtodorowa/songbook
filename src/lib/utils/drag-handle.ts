import type { Attachment } from "svelte/attachments";

/** A press that travels less than this is a click. */
const DRAG_THRESHOLD_PX = 3;
const ARROW_STEP_PX = 4;

type Handlers = {
  /** Sideways unless it says otherwise. */
  axis?: "x" | "y";
  onPress?: () => void;
  /** How far the pointer has come along the axis since it went down. Alt asks for no snapping. */
  onDrag: (pixels: number, free: boolean) => void;
  onDrop: () => void;
  onCancel: () => void;
};

/**
 * Dragging along one axis, by pointer or with the arrow keys. The handlers are kept as they
 * were at the start, so pass functions that read current state when called.
 */
export function dragHandle({
  axis = "x",
  onPress,
  onDrag,
  onDrop,
  onCancel,
}: Handlers): Attachment<HTMLElement> {
  return (node) => {
    const [backKey, forwardKey] =
      axis === "x" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const along = (event: PointerEvent) => (axis === "x" ? event.clientX : event.clientY);
    let startedAt: number | null = null;
    let dragging = false;

    function end() {
      startedAt = null;
      dragging = false;
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0) return;
      event.stopPropagation();
      node.setPointerCapture(event.pointerId);
      startedAt = along(event);
      onPress?.();
    }

    function onPointerMove(event: PointerEvent) {
      if (startedAt == null) return;
      const pixels = along(event) - startedAt;
      dragging ||= Math.abs(pixels) >= DRAG_THRESHOLD_PX;
      if (dragging) onDrag(pixels, event.altKey);
    }

    function onPointerUp() {
      if (dragging) onDrop();
      end();
    }

    function onPointerCancel() {
      if (dragging) onCancel();
      end();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && dragging) {
        onPointerCancel();
        return;
      }
      if (event.key !== backKey && event.key !== forwardKey) return;
      event.preventDefault();
      event.stopPropagation();
      onDrag(event.key === backKey ? -ARROW_STEP_PX : ARROW_STEP_PX, true);
      onDrop();
    }

    const listeners = new AbortController();
    const { signal } = listeners;
    node.addEventListener("pointerdown", onPointerDown, { signal });
    node.addEventListener("pointermove", onPointerMove, { signal });
    node.addEventListener("pointerup", onPointerUp, { signal });
    node.addEventListener("pointercancel", onPointerCancel, { signal });
    node.addEventListener("keydown", onKeyDown, { signal });
    return () => listeners.abort();
  };
}
