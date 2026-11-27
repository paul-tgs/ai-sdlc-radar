import { describe, expect, it } from "vitest";
import demoRoadmap from "../data/ai-sdlc.json";
import claudeRoadmap from "../data/claude-playbook.json";
import humanRoadmap from "../data/human.json";
import {
  ROADMAP_SOURCES,
  resolveRoadmapSource,
  validateRoadmap,
} from "../roadmap.js";

function validRoadmap() {
  return {
    stages: [{ id: "build", name: "Build" }],
    items: [
      {
        id: "tooling",
        name: "Tooling",
        detail: "A useful tool.",
        stage: "build",
        status: "adopt",
      },
    ],
  };
}

describe("validateRoadmap", () => {
  it("accepts a valid roadmap and returns it unchanged", () => {
    const roadmap = validRoadmap();

    expect(validateRoadmap(roadmap)).toBe(roadmap);
  });

  it("validates all shipped roadmap data", () => {
    expect(() => validateRoadmap(demoRoadmap)).not.toThrow();
    expect(() => validateRoadmap(humanRoadmap)).not.toThrow();
    expect(() => validateRoadmap(claudeRoadmap)).not.toThrow();
  });

  it("requires stages and items arrays", () => {
    expect(() => validateRoadmap({ stages: [], items: {} })).toThrow(
      "Roadmap JSON must include stages and items arrays.",
    );
    expect(() => validateRoadmap(null)).toThrow(
      "Roadmap JSON must include stages and items arrays.",
    );
  });

  it("rejects duplicate or incomplete stage definitions", () => {
    const roadmap = validRoadmap();
    roadmap.stages.push({ id: "build", name: "Another build stage" });

    expect(() => validateRoadmap(roadmap)).toThrow(
      "Each stage must have a unique id and name.",
    );
    expect(() => validateRoadmap({ stages: [null], items: [] })).toThrow(
      "Each stage must have a unique id and name.",
    );
  });

  it.each([
    ["unknown status", (item) => (item.status = "unknown")],
    ["missing stage", (item) => (item.stage = "unknown")],
    ["duplicate id", (item, roadmap) => roadmap.items.push({ ...item })],
    ["unsafe URL scheme", (item) => (item.url = "javascript:alert(1)")],
    ["relative URL", (item) => (item.url = "/tooling")],
    ["empty item", (_item, roadmap) => (roadmap.items[0] = null)],
  ])("rejects items with %s", (_description, modifyItem) => {
    const roadmap = validRoadmap();
    modifyItem(roadmap.items[0], roadmap);

    expect(() => validateRoadmap(roadmap)).toThrow("Invalid roadmap item:");
  });

  it("allows absolute HTTP and HTTPS item links", () => {
    for (const url of ["https://example.com/tool", "http://example.com/tool"]) {
      const roadmap = validRoadmap();
      roadmap.items[0].url = url;

      expect(() => validateRoadmap(roadmap)).not.toThrow();
    }
  });
});

describe("resolveRoadmapSource", () => {
  it("resolves source names case-insensitively", () => {
    expect(resolveRoadmapSource("HUMAN")).toBe("human");
    expect(resolveRoadmapSource("Claude-Playbook")).toBe("claude-playbook");
  });

  it("falls back to the demo source for unknown hashes", () => {
    expect(resolveRoadmapSource("unknown")).toBe("demo");
    expect(resolveRoadmapSource("")).toBe("demo");
    expect(ROADMAP_SOURCES.demo.path).toBe("./data/ai-sdlc.json");
  });
});
