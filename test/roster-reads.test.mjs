import assert from "node:assert/strict";
import test from "node:test";
import { rosterReader } from "../store.mjs";

test("a warm roster reads changes only and keeps older participants and workspaces separate", async () => {
  const rows = Array.from({ length: 300 }, (_, i) => ({ id: String(i), name: "Guest " + i }));
  let reads = 0;
  let time = 1;
  const read = rosterReader({
    collection(group) {
      const people = group === "people" ? rows : [{ id: "0", name: "Other event" }];
      const snapshot = async (records) => {
        reads += Math.max(1, records.length);
        return {
          readTime: time++,
          docs: records.map((person) => ({ id: person.id, data: () => person })),
        };
      };
      return {
        get: () => snapshot(people),
        where(field, operator, since) {
          assert.equal(field, "rosterUpdatedAt");
          assert.equal(operator, ">=");
          return { get: () => snapshot(people.filter((p) => p[field] >= since)) };
        },
      };
    },
  });
  assert.equal((await read("people")).length, 300);
  assert.equal((await read("people")).length, 300);
  rows[0] = { ...rows[0], card: "TEST2345", rosterUpdatedAt: time++ };
  const updated = await read("people");
  assert.equal(updated[0].card, "TEST2345");
  assert.equal(updated.length, 300);
  assert.equal(reads, 302);
  assert.deepEqual(await read("event_other_people"), [{ id: "0", name: "Other event" }]);
});
