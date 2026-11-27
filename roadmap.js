export const STATUSES = ["adopt", "trial", "assess", "hold"];

export const ROADMAP_SOURCES = {
  demo: { path: "./data/ai-sdlc.json", url: null },
  human: {
    path: "./data/human.json",
    url: "https://github.com/gethuman-sh/human",
  },
  "claude-playbook": {
    path: "./data/claude-playbook.json",
    url: "https://claude.com/de/resources/articles/the-ai-native-sdlc-playbook",
  },
};

export function resolveRoadmapSource(requestedSource) {
  const source = requestedSource?.toLowerCase();
  return Object.hasOwn(ROADMAP_SOURCES, source) ? source : "demo";
}

function isValidExternalUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function validateRoadmap(data) {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    !Array.isArray(data.stages) ||
    !Array.isArray(data.items)
  ) {
    throw new Error("Roadmap JSON must include stages and items arrays.");
  }

  const stageIds = new Set();
  for (const stage of data.stages) {
    if (!stage || !stage.id || !stage.name || stageIds.has(stage.id)) {
      throw new Error("Each stage must have a unique id and name.");
    }
    stageIds.add(stage.id);
  }

  const itemIds = new Set();
  for (const item of data.items) {
    if (
      !item ||
      !item.id ||
      !item.name ||
      !item.detail ||
      !stageIds.has(item.stage) ||
      itemIds.has(item.id) ||
      !STATUSES.includes(item.status) ||
      (item.url !== undefined && !isValidExternalUrl(item.url))
    ) {
      throw new Error(`Invalid roadmap item: ${item?.id || "(missing id)"}.`);
    }
    itemIds.add(item.id);
  }

  return data;
}
