import { describe, expect, it } from "vitest";
import { isPhoneNumber } from "./phone";

describe("isPhoneNumber", () => {
  it("takes local and international numbers, spaced or not", () => {
    expect(isPhoneNumber("0712345678")).toBe(true);
    expect(isPhoneNumber("+255 (712) 345-678")).toBe(true);
    expect(isPhoneNumber("0712.345.678")).toBe(true);
  });

  it("refuses an email, words and numbers too short or long", () => {
    expect(isPhoneNumber("someone@gmail.com")).toBe(false);
    expect(isPhoneNumber("call me")).toBe(false);
    expect(isPhoneNumber("12345")).toBe(false);
    expect(isPhoneNumber("1234567890123456")).toBe(false);
    expect(isPhoneNumber("")).toBe(false);
  });
});
