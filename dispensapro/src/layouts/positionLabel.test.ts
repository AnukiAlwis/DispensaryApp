import { positionLabel } from "./positionLabel";

describe("positionLabel", () => {
  it("shows Owner for an owner with no position (repro)", () => {
    expect(positionLabel({ roles: ["OWNER"], displayPosition: undefined })).toBe("Owner");
  });

  it("treats an empty position like no position for an owner", () => {
    expect(positionLabel({ roles: ["OWNER"], displayPosition: "" })).toBe("Owner");
    expect(positionLabel({ roles: ["OWNER"], displayPosition: null })).toBe("Owner");
  });

  it("keeps the saved position when there is one", () => {
    expect(positionLabel({ roles: ["DOCTOR"], displayPosition: "DOCTOR" })).toBe("DOCTOR");
  });

  it("keeps the doctor position for a doctor who is also the owner", () => {
    expect(positionLabel({ roles: ["DOCTOR", "OWNER"], displayPosition: "DOCTOR" })).toBe("DOCTOR");
  });

  it("shows Owner when the owner role is one of several roles", () => {
    expect(positionLabel({ roles: ["ADMIN", "OWNER"] })).toBe("Owner");
  });

  it("still shows No position for other users without a position", () => {
    expect(positionLabel({ roles: ["NURSE"] })).toBe("No position");
    expect(positionLabel({ roles: [] })).toBe("No position");
    expect(positionLabel({ roles: null })).toBe("No position");
  });

  it("shows No position when there is no user", () => {
    expect(positionLabel(null)).toBe("No position");
    expect(positionLabel(undefined)).toBe("No position");
  });
});
