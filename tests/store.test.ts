import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ConflictError, del, getJSON, getSecretJSON, list, putJSON, putSecretJSON } from "../server/store";

describe("local store", () => {
  it("puts, gets, lists and deletes", async () => {
    await putJSON("t/a.json", { n: 1 });
    await putJSON("t/b.json", { n: 2 });
    expect(await getJSON("t/a.json")).toEqual({ n: 1 });
    expect((await list("t/")).sort()).toEqual(["t/a.json", "t/b.json"]);
    await del("t/a.json");
    expect(await getJSON("t/a.json")).toBeNull();
  });
  it("refuses to overwrite when asked", async () => {
    await putJSON("once.json", 1, { overwrite: false });
    await expect(putJSON("once.json", 2, { overwrite: false })).rejects.toBeInstanceOf(ConflictError);
  });
  it("stores secret records encrypted", async () => {
    await putSecretJSON("admin/x.json", { hash: "plain-text-marker" });
    const raw = readFileSync(join(process.env.MM_DATA_DIR!, "admin/x.json"), "utf8");
    expect(raw).not.toContain("plain-text-marker");
    expect(await getSecretJSON("admin/x.json")).toEqual({ hash: "plain-text-marker" });
  });
  it("rejects path traversal keys", async () => {
    await expect(putJSON("../escape.json", 1)).rejects.toThrow();
    await expect(getJSON("a/../../b.json")).rejects.toThrow();
  });
});
