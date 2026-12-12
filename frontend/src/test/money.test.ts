import { describe, expect, it } from "vitest";

import { formatCents, formatMoney, multiplyPriceToCents, priceToCents } from "../utils/money";

describe("money helpers", () => {
  it("parses 2-decimal strings to integer cents without float drift", () => {
    expect(priceToCents("49.50")).toBe(4950);
    expect(priceToCents("0.10")).toBe(10);
    expect(priceToCents("120.00")).toBe(12000);
    expect(priceToCents("0.07")).toBe(7);
  });

  it("formats cents back to a dollar string exactly", () => {
    expect(formatMoney("49.50")).toBe("$49.50");
    expect(formatMoney("0.07")).toBe("$0.07");
    expect(formatMoney("120.00")).toBe("$120.00");
    expect(formatCents(4950)).toBe("$49.50");
  });

  it("multiplies price by quantity in cents", () => {
    expect(multiplyPriceToCents("40.00", 3)).toBe(12000);
    expect(formatCents(multiplyPriceToCents("19.99", 3))).toBe("$59.97");
  });
});
