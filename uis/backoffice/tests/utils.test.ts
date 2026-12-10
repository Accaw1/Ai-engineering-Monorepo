import { formatDate, formatDateTime } from "../src/lib/format";
import { emptyFormValues, validateCandidate } from "../src/lib/validation";

describe("candidate form utilities", () => {
  it("creates an empty form with the selected position", () => {
    expect(emptyFormValues("Executive Assistant")).toEqual({
      full_name: "",
      email: "",
      phone: "",
      position: "Executive Assistant",
      linkedin_url: "",
      cv_url: "",
      experience_years: "",
    });
  });

  it("accepts valid candidate data and reports invalid fields", () => {
    const valid = {
      full_name: "Jane Doe",
      email: "jane@example.com",
      phone: "+57 300 123 4567",
      position: "Executive Assistant",
      linkedin_url: "",
      cv_url: "",
      experience_years: "0",
    };
    expect(validateCandidate(valid)).toEqual({});

    expect(validateCandidate({
      ...valid,
      full_name: " ",
      email: "not-an-email",
      phone: "123",
      experience_years: "-1",
      linkedin_url: "javascript:alert(1)",
    })).toMatchObject({
      full_name: expect.any(String),
      email: expect.any(String),
      phone: expect.any(String),
      experience_years: expect.any(String),
      linkedin_url: expect.any(String),
    });
  });
});

describe("date formatting utilities", () => {
  it("formats valid dates and date-times", () => {
    expect(formatDate("2026-03-15T12:00:00")).toBe("Mar 15, 2026");
    expect(formatDateTime("2026-03-15T14:05:00")).toContain("Mar 15, 2026");
    expect(formatDateTime("2026-03-15T14:05:00")).toMatch(/2:05/);
  });

  it("returns a safe placeholder for malformed dates", () => {
    expect(formatDate("not-a-date")).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
  });
});
