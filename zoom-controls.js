import { INITIAL_VIEW_BOX, MIN_VIEW_BOX_SIZE } from "./radar-constants.js";

export function attachZoomControls(svg, onViewChange) {
  let viewBox = { ...INITIAL_VIEW_BOX };
  const activePointers = new Map();
  let gesture;

  function setViewBox(x, y, size) {
    const boundedSize = Math.min(INITIAL_VIEW_BOX.size, Math.max(MIN_VIEW_BOX_SIZE, size));
    const maxX = INITIAL_VIEW_BOX.x + INITIAL_VIEW_BOX.size - boundedSize;
    const maxY = INITIAL_VIEW_BOX.y + INITIAL_VIEW_BOX.size - boundedSize;
    const nextViewBox = {
      x: Math.max(INITIAL_VIEW_BOX.x, Math.min(x, maxX)),
      y: Math.max(INITIAL_VIEW_BOX.y, Math.min(y, maxY)),
      size: boundedSize,
    };
    if (
      nextViewBox.x === viewBox.x &&
      nextViewBox.y === viewBox.y &&
      nextViewBox.size === viewBox.size
    ) {
      return;
    }
    viewBox = nextViewBox;
    svg.setAttribute(
      "viewBox",
      `${viewBox.x} ${viewBox.y} ${viewBox.size} ${viewBox.size}`,
    );
    onViewChange();
  }

  function toViewBoxPoint(clientX, clientY, box = viewBox) {
    const bounds = svg.getBoundingClientRect();
    return {
      x: box.x + ((clientX - bounds.left) / bounds.width) * box.size,
      y: box.y + ((clientY - bounds.top) / bounds.height) * box.size,
    };
  }

  function zoomAt(clientX, clientY, factor) {
    const point = toViewBoxPoint(clientX, clientY);
    const size = Math.min(
      INITIAL_VIEW_BOX.size,
      Math.max(MIN_VIEW_BOX_SIZE, viewBox.size / factor),
    );
    const ratio = size / viewBox.size;
    setViewBox(
      point.x - (point.x - viewBox.x) * ratio,
      point.y - (point.y - viewBox.y) * ratio,
      size,
    );
  }

  function midpoint(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }

  function distance(first, second) {
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  function beginPan(pointer) {
    gesture = {
      type: "pan",
      startPointer: pointer,
      startViewBox: { ...viewBox },
    };
  }

  svg.addEventListener(
    "wheel",
    (event) => {
      const factor = Math.exp(-event.deltaY * 0.001);
      const nextSize = Math.min(
        INITIAL_VIEW_BOX.size,
        Math.max(MIN_VIEW_BOX_SIZE, viewBox.size / factor),
      );
      if (nextSize === viewBox.size) return;
      event.preventDefault();
      zoomAt(event.clientX, event.clientY, factor);
    },
    { passive: false },
  );

  svg.addEventListener("pointerdown", (event) => {
    if (
      event.pointerType === "mouse" &&
      (event.button !== 0 || event.target.closest?.(".radar-point"))
    ) {
      return;
    }
    if (event.pointerType === "touch") event.preventDefault();
    const pointer = { x: event.clientX, y: event.clientY };
    activePointers.set(event.pointerId, pointer);
    if (event.pointerType === "touch") svg.setPointerCapture(event.pointerId);

    if (activePointers.size === 1) {
      beginPan(pointer);
    } else if (activePointers.size === 2) {
      const [first, second] = activePointers.values();
      gesture = {
        type: "pinch",
        startDistance: distance(first, second),
        startMidpoint: midpoint(first, second),
        startViewBox: { ...viewBox },
      };
    }
  });

  svg.addEventListener("pointermove", (event) => {
    if (!activePointers.has(event.pointerId)) return;
    const pointer = { x: event.clientX, y: event.clientY };
    activePointers.set(event.pointerId, pointer);

    if (gesture?.type === "pan" && activePointers.size === 1) {
      const bounds = svg.getBoundingClientRect();
      const { startPointer, startViewBox } = gesture;
      const dx = ((pointer.x - startPointer.x) / bounds.width) * startViewBox.size;
      const dy = ((pointer.y - startPointer.y) / bounds.height) * startViewBox.size;
      setViewBox(startViewBox.x - dx, startViewBox.y - dy, startViewBox.size);
    } else if (gesture?.type === "pinch" && activePointers.size === 2) {
      const [first, second] = activePointers.values();
      const center = midpoint(first, second);
      const startViewBox = gesture.startViewBox;
      const centerInViewBox = toViewBoxPoint(
        gesture.startMidpoint.x,
        gesture.startMidpoint.y,
        startViewBox,
      );
      const bounds = svg.getBoundingClientRect();
      const size = Math.min(
        INITIAL_VIEW_BOX.size,
        Math.max(
          MIN_VIEW_BOX_SIZE,
          gesture.startViewBox.size * gesture.startDistance / distance(first, second),
        ),
      );
      setViewBox(
        centerInViewBox.x - ((center.x - bounds.left) / bounds.width) * size,
        centerInViewBox.y - ((center.y - bounds.top) / bounds.height) * size,
        size,
      );
    }
  });

  function endPointer(event) {
    activePointers.delete(event.pointerId);
    if (activePointers.size === 1) {
      beginPan(activePointers.values().next().value);
    } else {
      gesture = undefined;
    }
  }

  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
}
