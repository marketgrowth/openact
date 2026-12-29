import { test } from "node:test";
import assert from "node:assert/strict";
import { clampWidth, readWidths } from "../packages/ui/src/lib/column-widths.ts";

test("saved column widths come back, and bad values are dropped", () => {
  assert.deepEqual(readWidths('{"title":420,"tags":160}'), { title: 420, tags: 160 });
  assert.deepEqual(readWidths('{"title":420,"tags":"wide","folder":-4,"edited":null}'), { title: 420 });
});

test("a broken or empty save gives the automatic widths", () => {
  for (const text of [null, "", "{", "null", "[300]", "{}", '{"title":0}']) assert.equal(readWidths(text), null, String(text));
});

test("a column stays between its minimum and the width of the page", () => {
  assert.equal(clampWidth(40, 80, 1000), 80);
  assert.equal(clampWidth(400.6, 80, 1000), 401);
  assert.equal(clampWidth(2000, 80, 1000), 1000);
  assert.equal(clampWidth(20, 160, 120), 160);
});
