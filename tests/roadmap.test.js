import { describe, expect, it } from "vitest";
import Ajv from "ajv";
import demoRoadmap from "../radar/data/ai-sdlc.json";
import claudeRoadmap from "../radar/data/claude-playbook.json";
import humanRoadmap from "../radar/data/human.json";
import kmpRoadmap from "../radar/data/ios-android-kmp.json";
import roadmapSchema from "../radar/data/roadmap.schema.json";
import {
  ALL_FILTER,
  ROADMAP_SOURCES,
  itemMatchesFilter,
  resolveFilter,
  resolveRoadmapSource,
  validateRoadmap,
} from "../radar/js/roadmap.js";

const validateRoadmapSchema = new Ajv().compile(roadmapSchema);

function validRoadmap() {
  return {
    name: "test",
    stages: [{ id: "build", number: "01", name: "Build" }],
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
    for (const roadmap of [demoRoadmap, humanRoadmap, claudeRoadmap, kmpRoadmap]) {
      expect(() => validateRoadmap(roadmap)).not.toThrow();
      expect(
        validateRoadmapSchema(roadmap),
        JSON.stringify(validateRoadmapSchema.errors),
      ).toBe(true);
    }
    expect(kmpRoadmap.items).toHaveLength(68);
    expect(kmpRoadmap.items).toContainEqual(
      expect.objectContaining({
        id: "matt-pocock-skills",
        name: "Matt Pocock Skills",
        status: "adopt",
      }),
    );
    expect(kmpRoadmap.items).toContainEqual(
      expect.objectContaining({
        id: "memory-md",
        name: "MEMORY.md",
        stage: "agent-context",
        status: "trial",
      }),
    );
  });

  it("requires stages and items arrays", () => {
    expect(() => validateRoadmap({ name: "invalid", stages: [], items: {} })).toThrow(
      "Roadmap JSON must include stages and items arrays.",
    );
    expect(() => validateRoadmap(null)).toThrow(
      "Roadmap JSON must include stages and items arrays.",
    );
  });

  it("rejects duplicate or incomplete stage definitions", () => {
    const roadmap = validRoadmap();
    roadmap.stages.push({ id: "build", number: "02", name: "Another build stage" });

    expect(() => validateRoadmap(roadmap)).toThrow(
      "Each stage must have a unique id and name.",
    );
    expect(() => validateRoadmap({ stages: [null], items: [] })).toThrow(
      "Each stage must have a unique id and name.",
    );
  });

  it("rejects roadmap data that violates the schema", () => {
    const roadmap = validRoadmap();
    roadmap.unexpected = true;

    expect(validateRoadmapSchema(roadmap)).toBe(false);
    expect(() => validateRoadmap(roadmap)).toThrow(
      "Roadmap JSON must include a name and only supported properties.",
    );
  });

  it("applies the same GitHub metadata rules in the schema and the validator", () => {
    const meta = { stars: 1200, license: null, checked: "2026-12-08" };
    const cases = [
      [{ url: "https://github.com/owner/tool", github: meta }, true],
      [{ github: meta }, false],
      [{ url: "https://example.com/tool", github: meta }, false],
      [{ url: "https://github.com/owner/tool", github: { ...meta, stars: 1.5 } }, false],
      [{ url: "https://github.com/owner/tool", github: { ...meta, checked: "08.12.2026" } }, false],
      [{ url: "https://github.com/owner/tool", github: { stars: 1, license: "MIT" } }, false],
    ];

    for (const [fields, valid] of cases) {
      const roadmap = validRoadmap();
      Object.assign(roadmap.items[0], fields);

      expect(validateRoadmapSchema(roadmap)).toBe(valid);
      if (valid) expect(validateRoadmap(roadmap)).toBe(roadmap);
      else expect(() => validateRoadmap(roadmap)).toThrow("Invalid roadmap item:");
    }
  });

  it("rejects schema items with missing required fields", () => {
    const roadmap = validRoadmap();
    delete roadmap.items[0].detail;

    expect(validateRoadmapSchema(roadmap)).toBe(false);
    expect(() => validateRoadmap(roadmap)).toThrow("Invalid roadmap item:");
  });

  it.each([
    ["unknown status", (item) => (item.status = "unknown")],
    ["missing stage", (item) => (item.stage = "unknown")],
    ["duplicate id", (item, roadmap) => roadmap.items.push({ ...item })],
    ["unsafe URL scheme", (item) => (item.url = "javascript:alert(1)")],
    ["GitHub metadata without a url", (item) => (item.github = { stars: 1, license: "MIT", checked: "2026-12-08" })],
    [
      "GitHub metadata on a non-GitHub url",
      (item) => {
        item.url = "https://example.com/tool";
        item.github = { stars: 1, license: "MIT", checked: "2026-12-08" };
      },
    ],
    [
      "negative GitHub stars",
      (item) => {
        item.url = "https://github.com/owner/tool";
        item.github = { stars: -1, license: "MIT", checked: "2026-12-08" };
      },
    ],
    [
      "unknown GitHub metadata field",
      (item) => {
        item.url = "https://github.com/owner/tool";
        item.github = { stars: 1, license: "MIT", checked: "2026-12-08", forks: 2 };
      },
    ],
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

function filteredRoadmap() {
  const roadmap = validRoadmap();
  roadmap.filters = [
    { id: "android", name: "Android" },
    { id: "ios", name: "iOS" },
  ];
  roadmap.items[0].platforms = ["android"];
  return roadmap;
}

describe("platform filters", () => {
  it("accepts filters and item platforms in the schema and the validator", () => {
    const roadmap = filteredRoadmap();

    expect(validateRoadmapSchema(roadmap), JSON.stringify(validateRoadmapSchema.errors)).toBe(
      true,
    );
    expect(validateRoadmap(roadmap)).toBe(roadmap);
  });

  it.each([
    ["platforms without roadmap filters", (roadmap) => delete roadmap.filters],
    ["an unknown platform", (roadmap) => (roadmap.items[0].platforms = ["web"])],
    ["an empty platform list", (roadmap) => (roadmap.items[0].platforms = [])],
    ["a duplicate platform", (roadmap) => (roadmap.items[0].platforms = ["ios", "ios"])],
  ])("rejects items with %s", (_description, modify) => {
    const roadmap = filteredRoadmap();
    modify(roadmap);

    expect(() => validateRoadmap(roadmap)).toThrow("Invalid roadmap item:");
  });

  it.each([
    ["an empty filter list", (roadmap) => (roadmap.filters = [])],
    ["the reserved all id", (roadmap) => (roadmap.filters[0].id = ALL_FILTER)],
    ["a duplicate id", (roadmap) => roadmap.filters.push({ id: "ios", name: "iOS again" })],
    ["a missing name", (roadmap) => delete roadmap.filters[0].name],
  ])("rejects filters with %s", (_description, modify) => {
    const roadmap = filteredRoadmap();
    delete roadmap.items[0].platforms;
    modify(roadmap);

    expect(() => validateRoadmap(roadmap)).toThrow(/filter/);
  });

  it("shows platform-neutral items under every filter", () => {
    const neutral = { id: "agent" };
    const android = { id: "cli", platforms: ["android"] };

    expect(itemMatchesFilter(neutral, "ios")).toBe(true);
    expect(itemMatchesFilter(android, ALL_FILTER)).toBe(true);
    expect(itemMatchesFilter(android, "android")).toBe(true);
    expect(itemMatchesFilter(android, "ios")).toBe(false);
  });

  it("resolves filters case-insensitively and falls back to all", () => {
    expect(resolveFilter(kmpRoadmap, "IOS")).toBe("ios");
    expect(resolveFilter(kmpRoadmap, "web")).toBe(ALL_FILTER);
    expect(resolveFilter(kmpRoadmap, "")).toBe(ALL_FILTER);
    expect(resolveFilter(demoRoadmap, "ios")).toBe(ALL_FILTER);
  });

  it("tags every platform-specific KMP radar item", () => {
    const filterIds = kmpRoadmap.filters.map((filter) => filter.id);
    expect(filterIds).toEqual(["kmp", "android", "ios"]);
    for (const id of ["detekt", "swiftlint", "android-cli", "xcode-agent-access", "skie"]) {
      expect(kmpRoadmap.items.find((item) => item.id === id).platforms).toBeDefined();
    }
    for (const id of ["claude-code", "headroom", "gitleaks"]) {
      expect(kmpRoadmap.items.find((item) => item.id === id).platforms).toBeUndefined();
    }
  });
});

describe("resolveRoadmapSource", () => {
  it("resolves source names case-insensitively", () => {
    expect(resolveRoadmapSource("HUMAN")).toBe("human");
    expect(resolveRoadmapSource("Claude-Playbook")).toBe("claude-playbook");
    expect(resolveRoadmapSource("IOS-ANDROID-KMP")).toBe("ios-android-kmp");
  });

  it("falls back to the demo source for unknown hashes", () => {
    expect(resolveRoadmapSource("unknown")).toBe("demo");
    expect(resolveRoadmapSource("")).toBe("demo");
    expect(ROADMAP_SOURCES.demo.path).toBe("./data/ai-sdlc.json");
    expect(ROADMAP_SOURCES["ios-android-kmp"].path).toBe(
      "./data/ios-android-kmp.json",
    );
  });
});
