import { describe, expect, it } from "vitest";

import { normalizeApiBaseUrl } from "../api/client";

describe("normalizeApiBaseUrl", () => {
  it("strips trailing slashes and /api suffix while preserving host URL", () => {
    expect(normalizeApiBaseUrl("http://localhost:8000")).toBe("http://localhost:8000");
    expect(normalizeApiBaseUrl("https://eventhub-api.onrender.com/")).toBe(
      "https://eventhub-api.onrender.com"
    );
    expect(normalizeApiBaseUrl("https://eventhub-api.onrender.com/api")).toBe(
      "https://eventhub-api.onrender.com"
    );
    expect(normalizeApiBaseUrl("https://eventhub-api.onrender.com/api/")).toBe(
      "https://eventhub-api.onrender.com"
    );
  });
});
