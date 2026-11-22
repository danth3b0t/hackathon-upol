import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import type { Network } from "./network";
import { buildTopology } from "./topology";

// The published network (committed with the web app).
const network = JSON.parse(
  readFileSync(new URL("../../../apps/web/public/data/network.geojson", import.meta.url), "utf8"),
) as Network;
const topology = buildTopology(network);
const named = (name: string) =>
  network.features
    .filter((r) => r.properties.passenger && r.properties.name === name)
    .map((r) => r.properties.id);

describe("sectionChain", () => {
  test("covers one street between its cross streets, in both directions", () => {
    const [first] = named("Švermova");
    const chain = topology.sectionChain(first)!;
    const group = topology.groupEdges(chain.edges);
    expect(group).toHaveLength(1);
    expect(group[0]).toMatchObject({ street: "Švermova", directions: "both" });
    expect([group[0].from, group[0].to].sort()).toEqual(["Dánská", "tř. Svobody"]);
    // Stops at the junctions: the street has more edges than the section.
    expect(chain.edges.length).toBeLessThan(named("Švermova").length);
    for (const id of chain.forward) expect(chain.backward).toContain(topology.twinOf(id));
  });

  test("returns null for an unknown edge", () => {
    expect(topology.sectionChain("není-v-síti")).toBeNull();
  });
});

describe("groupEdges", () => {
  test("measures one direction for a both-direction group", () => {
    const chain = topology.sectionChain(named("Švermova")[0])!;
    const both = topology.groupEdges(chain.edges)[0];
    const one = topology.groupEdges(chain.forward)[0];
    expect(one.directions).toBe("one");
    expect(Math.abs(both.lengthM - one.lengthM)).toBeLessThanOrEqual(5);
    expect(one.lengthM).toBeGreaterThan(0);
  });

  test("splits edges of different streets and ignores unknown ids", () => {
    const a = topology.sectionChain(named("Švermova")[0])!.forward;
    const b = topology.sectionChain(named("Tylova")[0])!.forward;
    const groups = topology.groupEdges([...a, ...b, "není-v-síti"]);
    expect(groups.map((g) => g.street).sort()).toEqual(["Tylova", "Švermova"]);
    expect(topology.groupEdges([])).toEqual([]);
  });
});
