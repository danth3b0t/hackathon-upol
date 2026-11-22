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

const edgeLength = (id: string) => {
  const c = network.features.find((r) => r.properties.id === id)!.geometry.coordinates;
  let m = 0;
  for (let i = 1; i < c.length; i++)
    m += Math.hypot((c[i][0] - c[i - 1][0]) * 72200, (c[i][1] - c[i - 1][1]) * 111200);
  return m;
};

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

  test("takes the other carriageway of a divided road", () => {
    // Velkomoravská between Schweitzerova and Rooseveltova is a dual carriageway (directions > 15 m apart);
    // 111446269 is the 400 m eastbound edge in its middle.
    const group = topology.groupEdges(topology.sectionChain("111446269")!.edges);
    expect(group).toHaveLength(1);
    expect(group[0].directions).toBe("both");
    expect([group[0].from, group[0].to].sort()).toEqual(["Rooseveltova", "Schweitzerova"]);
    const back = group[0].backward.reduce((s, e) => s + edgeLength(e), 0);
    expect(back / group[0].lengthM).toBeGreaterThan(0.9);
    expect(back / group[0].lengthM).toBeLessThan(1.2);
  });

  test("ends main-road sections at interchanges of tertiary or higher class", () => {
    // East of Švýcarské nábřeží Velkomoravská has grade-separated interchanges (Holická, Tovární): long
    // secondary_link ramps join it. A section must not contain a joint where such a ramp starts or ends.
    const metres = (a: number[], b: number[]) =>
      Math.hypot((a[0] - b[0]) * 72200, (a[1] - b[1]) * 111200);
    const rampEnds = network.features
      .filter(
        (r) =>
          r.properties.passenger &&
          ["secondary_link", "primary_link"].includes(r.properties.class) &&
          edgeLength(r.properties.id) >= 100,
      )
      .flatMap((r) => [r.geometry.coordinates[0], r.geometry.coordinates.at(-1)!]);
    const byId = new Map(network.features.map((r) => [r.properties.id, r]));
    for (const id of ["1354093896#1", "40803387", "996675572"]) {
      const { forward } = topology.sectionChain(id)!;
      for (const joint of forward.slice(1).map((e) => byId.get(e)!.geometry.coordinates[0]))
        expect(Math.min(...rampEnds.map((p) => metres(p, joint)))).toBeGreaterThan(1);
    }
  });

  test("stops at a divided-road junction whose crossing street meets at a nearby node", () => {
    // At Rooseveltova the crossing street touches Velkomoravská's node with a lower-class piece; its main part
    // meets 12 m away. No section may run through that junction.
    const metres = (a: number[], b: number[]) =>
      Math.hypot((a[0] - b[0]) * 72200, (a[1] - b[1]) * 111200);
    const crossEnds = network.features
      .filter((r) => r.properties.passenger && r.properties.name === "Rooseveltova")
      .flatMap((r) => [r.geometry.coordinates[0], r.geometry.coordinates.at(-1)!]);
    const byId = new Map(network.features.map((r) => [r.properties.id, r]));
    for (const id of named("Velkomoravská")) {
      const { forward } = topology.sectionChain(id)!;
      for (const joint of forward.slice(1).map((e) => byId.get(e)!.geometry.coordinates[0]))
        expect(Math.min(...crossEnds.map((p) => metres(p, joint)))).toBeGreaterThan(40);
    }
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
