// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import demoRoadmap from "../data/ai-sdlc.json";
import { createRadarSvg } from "../radar-svg.js";
import { SECTOR_COLORS } from "../radar-constants.js";
import { attachZoomControls } from "../zoom-controls.js";

describe("createRadarSvg", () => {
  it("renders a sector for every stage and status, plus every roadmap item", () => {
    const { svg, layoutPointLabels } = createRadarSvg(demoRoadmap, vi.fn(), vi.fn());

    expect(svg.querySelectorAll(".radar-sector")).toHaveLength(
      demoRoadmap.stages.length * 4,
    );
    expect(svg.querySelectorAll(".radar-stage-label")).toHaveLength(
      demoRoadmap.stages.length,
    );
    expect(svg.querySelectorAll(".radar-point")).toHaveLength(demoRoadmap.items.length);
    expect(
      svg.querySelector('.radar-sector[data-stage-index="0"]').getAttribute("fill"),
    ).toBe(SECTOR_COLORS[0]);
    expect(() => layoutPointLabels()).not.toThrow();
  });
});

describe("attachZoomControls", () => {
  it("zooms the view box in response to the mouse wheel", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const onViewChange = vi.fn();
    attachZoomControls(svg, onViewChange);

    svg.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: -100,
        clientX: 50,
        clientY: 50,
        cancelable: true,
      }),
    );

    expect(Number(svg.getAttribute("viewBox").split(" ")[2])).toBeLessThan(1120);
    expect(onViewChange).toHaveBeenCalledOnce();
  });
});
