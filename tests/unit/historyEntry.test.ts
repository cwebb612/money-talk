import HistoryEntry from "../../lib/db/models/historyEntry";

describe("HistoryEntry", () => {
  it("reads and writes the original activities collection", () => {
    expect(HistoryEntry.collection.name).toBe("activities");
  });
});
