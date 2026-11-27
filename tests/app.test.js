// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import demoRoadmap from "../data/ai-sdlc.json";

describe("app startup", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the hash-selected roadmap and renders the chart", async () => {
    document.body.innerHTML = `
      <select id="data-source">
        <option value="demo">demo</option>
        <option value="human">human</option>
        <option value="claude-playbook">Claude playbook</option>
      </select>
      <div id="source-urls"></div>
      <div id="diagram"></div>
    `;
    window.history.replaceState(null, "", "/#human");
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { ready: Promise.resolve() },
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(demoRoadmap),
    });
    vi.stubGlobal("fetch", fetchMock);

    await import("../app.js");

    await vi.waitFor(() => {
      expect(document.querySelector(".radar-svg")).not.toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledWith("./data/human.json");
    expect(document.querySelector("#data-source").value).toBe("human");
    expect(document.querySelectorAll(".radar-point")).toHaveLength(
      demoRoadmap.items.length,
    );
    expect(document.querySelector(".source-url").textContent).toBe(
      "https://github.com/gethuman-sh/human",
    );
  });
});
