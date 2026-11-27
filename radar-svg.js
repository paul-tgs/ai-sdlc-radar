import { createSvgElement } from "./dom.js";
import {
  FIRST_STAGE_START,
  INITIAL_VIEW_BOX,
  LONG_LABEL_STAGE_CLEARANCE_DEGREES,
  OUTER_LABEL_RADIUS,
  OUTER_RING_RADIUS,
  RING_BOUNDS,
  RING_RADII,
  SECTOR_COLORS,
  STAGE_COLORS,
} from "./radar-constants.js";
import { STATUSES } from "./roadmap.js";

function polarPoint(radius, angleDegrees) {
  const angle = (angleDegrees * Math.PI) / 180;
  return {
    x: 500 + radius * Math.cos(angle),
    y: 500 + radius * Math.sin(angle),
  };
}

function wrapLabel(text, maxLength = 19) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && `${line} ${word}`.length > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function setPointLabel(label, text, angle, maxLength) {
  const lines = wrapLabel(text, maxLength);
  const width = Math.max(...lines.map((line) => line.length * 6));
  const normalizedAngle = ((angle % 360) + 360) % 360;
  const flipLabel = normalizedAngle > 90 && normalizedAngle < 270;
  const labelOffset = (flipLabel ? -1 : 1) * (15 + width / 2);
  const rotation = flipLabel ? angle + 180 : angle;
  const firstLineOffset = -((lines.length - 1) / 2);

  label.setAttribute("transform", `rotate(${rotation}) translate(${labelOffset} 0)`);
  label.replaceChildren(
    ...lines.map((line, index) =>
      createSvgElement(
        "tspan",
        { x: 0, dy: index === 0 ? `${firstLineOffset}em` : "1em" },
        line,
      ),
    ),
  );
}

function rectanglesOverlap(first, second) {
  const padding = 3;
  return (
    first.left < second.right + padding &&
    first.right + padding > second.left &&
    first.top < second.bottom + padding &&
    first.bottom + padding > second.top
  );
}

function annularSectorPath(innerRadius, outerRadius, startAngle, endAngle) {
  const outerStart = polarPoint(outerRadius, startAngle);
  const outerEnd = polarPoint(outerRadius, endAngle);
  const innerEnd = polarPoint(innerRadius, endAngle);
  const innerStart = polarPoint(innerRadius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}

function arcPath(radius, startAngle, endAngle, sweep) {
  const start = polarPoint(radius, startAngle);
  const end = polarPoint(radius, endAngle);
  const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${end.x} ${end.y}`;
}

function stageCenterAngle(index, sectorAngle) {
  return FIRST_STAGE_START + index * sectorAngle + sectorAngle / 2;
}

export function createRadarSvg(data, showItemCard, hideItemCard) {
  const sectorAngle = 360 / data.stages.length;
  const stageHeadings = data.stages.map((stage, index) => {
    const nameParts = stage.name.split(" & ");
    const lines =
      nameParts.length === 2 ? [`${nameParts[0]} &`, nameParts[1]] : [stage.name];
    return {
      stage,
      index,
      angle: stageCenterAngle(index, sectorAngle),
      lines,
    };
  });
  const svg = createSvgElement("svg", {
    class: "radar-svg",
    viewBox: `${INITIAL_VIEW_BOX.x} ${INITIAL_VIEW_BOX.y} ${INITIAL_VIEW_BOX.size} ${INITIAL_VIEW_BOX.size}`,
    role: "img",
    "aria-label": `AI-native SDLC radar with ${data.stages.length} stage quadrants.`,
  });
  const definitions = createSvgElement("defs");
  svg.append(definitions);

  const content = createSvgElement("g", { class: "radar-content" });
  const stageLabels = [];
  const itemLabels = [];
  stageHeadings.forEach(({ stage, index, angle }) => {
    const start = FIRST_STAGE_START + index * sectorAngle;
    for (const status of STATUSES) {
      const [innerRadius, outerRadius] = RING_BOUNDS[status];
      content.append(
        createSvgElement("path", {
          d: annularSectorPath(innerRadius, outerRadius, start, start + sectorAngle),
          class: "radar-sector",
          fill: SECTOR_COLORS[index % SECTOR_COLORS.length],
          "data-stage-index": index,
          "data-status": status,
          "aria-hidden": "true",
        }),
      );
    }

    const lowerHalf = Math.sin((angle * Math.PI) / 180) > 0;
    const pathStart = angle + (lowerHalf ? sectorAngle / 2 : -sectorAngle / 2);
    const pathEnd = angle + (lowerHalf ? -sectorAngle / 2 : sectorAngle / 2);
    const pathId = `radar-stage-path-${index}`;
    definitions.append(
      createSvgElement("path", {
        id: pathId,
        d: arcPath(OUTER_LABEL_RADIUS, pathStart, pathEnd, lowerHalf ? 0 : 1),
      }),
    );
    const label = createSvgElement("text", {
      class: "radar-stage-label",
      "data-stage-index": index,
      "text-anchor": "middle",
      "aria-label": stage.name,
    });
    label.append(
      createSvgElement(
        "textPath",
        { href: `#${pathId}`, startOffset: "50%" },
        stage.name,
      ),
    );
    content.append(label);
    stageLabels.push(label);
  });

  for (const radius of RING_RADII) {
    content.append(
      createSvgElement("circle", {
        cx: 500,
        cy: 500,
        r: radius,
        class: "radar-ring",
      }),
    );
  }

  data.stages.forEach((_, index) => {
    const point = polarPoint(OUTER_RING_RADIUS, FIRST_STAGE_START + index * sectorAngle);
    content.append(
      createSvgElement("line", {
        x1: 500,
        y1: 500,
        x2: point.x,
        y2: point.y,
        class: "radar-divider",
      }),
    );
  });

  for (const status of STATUSES) {
    const [innerRadius, outerRadius] = RING_BOUNDS[status];
    const labelPoint = polarPoint((innerRadius + outerRadius) / 2, -90);
    const title = status[0].toUpperCase() + status.slice(1);
    const label = createSvgElement("g", {
      class: "radar-zone-label",
      "data-status": status,
    });
    label.append(
      createSvgElement("rect", {
        x: labelPoint.x - 34,
        y: labelPoint.y - 10,
        width: 68,
        height: 20,
        rx: 10,
        class: "radar-zone-label-bg",
      }),
      createSvgElement(
        "text",
        {
          x: labelPoint.x,
          y: labelPoint.y,
          class: "radar-zone-label-text",
          "text-anchor": "middle",
          "dominant-baseline": "middle",
        },
        title,
      ),
    );
    content.append(label);
  }

  content.append(
    createSvgElement("circle", { cx: 500, cy: 500, r: 38, class: "radar-core" }),
    createSvgElement(
      "text",
      {
        x: 500,
        y: 500,
        class: "radar-core-label",
        "text-anchor": "middle",
        "dominant-baseline": "middle",
      },
      "AI SDLC",
    ),
  );

  for (const stage of data.stages) {
    const stageIndex = data.stages.findIndex((entry) => entry.id === stage.id);
    const stageStart = FIRST_STAGE_START + stageIndex * sectorAngle;
    const stageSpan = sectorAngle;
    const stageItems = data.items.filter((item) => item.stage === stage.id);
    const indexById = new Map(stageItems.map((item, index) => [item.id, index + 1]));
    const byStatus = new Map();

    for (const item of stageItems) {
      if (!byStatus.has(item.status)) byStatus.set(item.status, []);
      byStatus.get(item.status).push(item);
    }

    for (const [status, items] of byStatus) {
      const [innerRadius, outerRadius] = RING_BOUNDS[status];
      items.forEach((item, index) => {
        const baseAngle = stageStart + (stageSpan * (index + 1)) / (items.length + 1);
        const angle =
          items.length === 1 && item.name.length > 24
            ? baseAngle + LONG_LABEL_STAGE_CLEARANCE_DEGREES
            : baseAngle;
        const radius = (innerRadius + outerRadius) / 2;
        const point = polarPoint(radius, angle);
        const group = createSvgElement("g", {
          class: `radar-point ${item.status}`,
          "data-stage-index": stageIndex,
          "data-status": item.status,
          transform: `translate(${point.x} ${point.y})`,
          role: "button",
          tabindex: 0,
          "aria-label": `Show details for ${item.name}, ${item.status}`,
        });
        const itemLabel = createSvgElement("text", {
          class: "radar-point-label",
          "text-anchor": "middle",
          "dominant-baseline": "central",
        });
        setPointLabel(itemLabel, item.name, angle, 19);
        itemLabels.push({ element: itemLabel, text: item.name, angle });
        const marker = createSvgElement("circle", {
          r: 10,
          fill: STAGE_COLORS[stageIndex % STAGE_COLORS.length],
        });
        group.append(
          marker,
          createSvgElement(
            "text",
            {
              x: 0,
              y: 0,
              "text-anchor": "middle",
              "dominant-baseline": "central",
            },
            String(indexById.get(item.id)),
          ),
          itemLabel,
        );
        marker.addEventListener("pointerenter", () => showItemCard(item, group));
        marker.addEventListener("pointerleave", hideItemCard);
        group.addEventListener("focus", () => {
          showItemCard(item, group);
          setActiveRing(item.status);
        });
        group.addEventListener("blur", () => {
          hideItemCard();
          setActiveRing(null);
        });
        content.append(group);
      });
    }
  }

  const statusElements = content.querySelectorAll("[data-status]");
  function setActiveRing(status) {
    svg.classList.toggle("has-active-ring", status !== null);
    statusElements.forEach((element) => {
      element.classList.toggle(
        "is-dimmed",
        status !== null && element.getAttribute("data-status") !== status,
      );
    });
  }
  function getStatusAtPointer(event) {
    const transform = content.getScreenCTM();
    if (!transform) return null;
    const pointer = svg.createSVGPoint();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const localPoint = pointer.matrixTransform(transform.inverse());
    const distance = Math.hypot(localPoint.x - 500, localPoint.y - 500);
    return (
      STATUSES.find((status) => {
        const [innerRadius, outerRadius] = RING_BOUNDS[status];
        return distance >= innerRadius && distance < outerRadius;
      }) ?? null
    );
  }
  svg.addEventListener("pointermove", (event) => {
    setActiveRing(getStatusAtPointer(event));
  });
  svg.addEventListener("pointerleave", () => setActiveRing(null));

  svg.append(content);
  function layoutPointLabels() {
    const headingBounds = stageLabels.map((label) => label.getBoundingClientRect());
    for (const itemLabel of itemLabels) {
      for (let maxLength = 19; maxLength >= 8; maxLength -= 1) {
        setPointLabel(itemLabel.element, itemLabel.text, itemLabel.angle, maxLength);
        const labelBounds = itemLabel.element.getBoundingClientRect();
        if (!headingBounds.some((bounds) => rectanglesOverlap(labelBounds, bounds))) break;
      }
    }
  }
  return { svg, layoutPointLabels };
}
