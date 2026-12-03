import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// RUN-145: the browser tab shows the TripBook logo (components/ui.tsx Logo), not the template favicon.
const root = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

function sources(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? sources(path) : /\.(tsx?|css|svg|json|html)$/.test(name) ? [path] : [];
  });
}

describe("tab icon", () => {
  it("app/icon.svg is a square coral rounded tile with the white travel_explore glyph", () => {
    const svg = read("app/icon.svg");
    const coral = /--color-coral:\s*(#[0-9a-f]{6})/i.exec(read("app/globals.css"))![1];
    expect(svg).toMatch(/viewBox="0 0 64 64"/);
    expect(svg).toMatch(new RegExp(`<rect[^>]*rx="\\d+"[^>]*fill="${coral}"`, "i"));
    expect(svg).toMatch(/<path fill="#fff"[^>]*d="M480-80q-83 0-156-31\.5/);
  });
  it("the template favicon is gone and nothing refers to it", () => {
    expect(existsSync(join(root, "app/favicon.ico"))).toBe(false);
    const hits = ["app", "components", "lib", "public"].flatMap(sources).filter((path) => /favicon/i.test(read(path)));
    expect(hits).toEqual([]);
  });
  it("app/apple-icon.png is a 180×180 PNG", () => {
    const png = readFileSync(join(root, "app/apple-icon.png"));
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
  });
});
