import { ALL_FILTER, ROADMAP_SOURCES, resolveFilter, resolveRoadmapSource } from "./roadmap.js";
import { createElement } from "./dom.js";
import { renderRoadmap } from "./radar-view.js";

const diagram = document.querySelector("#diagram");
const dataSource = document.querySelector("#data-source");
const sourceUrl = document.querySelector("#source-url");

function renderSourceUrl(url) {
  if (!url) {
    sourceUrl.hidden = true;
    sourceUrl.removeAttribute("href");
    return;
  }
  sourceUrl.href = url;
  sourceUrl.hidden = false;
}

let roadmapLoadSequence = 0;
// The rendered roadmap, so a filter-only hash change does not reload or re-render.
let current = null;

// Hash format: #<source> or #<source>/<filter>, for example #ios-android-kmp/ios.
function parseHash(hash) {
  const [source = "", filter = ""] = hash.replace(/^#/, "").toLowerCase().split("/");
  return { source, filter };
}

function formatHash(source, filter) {
  return filter && filter !== ALL_FILTER ? `#${source}/${filter}` : `#${source}`;
}

function replaceHash(hash) {
  if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
}

async function loadRoadmap(source, requestedFilter) {
  const loadSequence = ++roadmapLoadSequence;
  renderSourceUrl(null);
  try {
    const sourceConfig = ROADMAP_SOURCES[source];
    renderSourceUrl(sourceConfig.url);
    const response = await fetch(sourceConfig.path);
    if (!response.ok) throw new Error(`Could not load roadmap (${response.status}).`);
    const roadmap = await response.json();
    if (loadSequence !== roadmapLoadSequence) return;
    const filter = resolveFilter(roadmap, requestedFilter);
    replaceHash(formatHash(source, filter));
    const view = renderRoadmap(roadmap, diagram, {
      filter,
      onFilterChange: (filterId) => {
        current.filter = filterId;
        replaceHash(formatHash(source, filterId));
      },
    });
    current = { source, roadmap, filter, view };
  } catch (error) {
    if (loadSequence !== roadmapLoadSequence) return;
    current = null;
    console.error(error);
    renderSourceUrl(null);
    diagram.replaceChildren(
      createElement(
        "p",
        "load-error",
        `The ${source} data source could not be loaded. Serve this folder over HTTP and verify its JSON file.`,
      ),
    );
  }
}

function syncRoadmapSourceFromUrl() {
  const requested = parseHash(window.location.hash);
  const source = resolveRoadmapSource(requested.source);
  dataSource.value = source;
  if (current?.source === source) {
    const filter = resolveFilter(current.roadmap, requested.filter);
    replaceHash(formatHash(source, filter));
    if (filter !== current.filter) {
      current.filter = filter;
      current.view.setFilter(filter);
    }
    return;
  }
  replaceHash(formatHash(source, requested.filter));
  current = null;
  loadRoadmap(source, requested.filter);
}

dataSource.addEventListener("change", () => {
  const hash = `#${dataSource.value}`;
  if (window.location.hash !== hash) window.location.hash = dataSource.value;
});
window.addEventListener("hashchange", syncRoadmapSourceFromUrl);
syncRoadmapSourceFromUrl();

