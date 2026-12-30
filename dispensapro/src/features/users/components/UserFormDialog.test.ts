import { validateUserForm } from "./UserFormDialog";

const valid = {
  username: "newnurse", fullName: "New Nurse", email: "n@example.com", phone: "0770000002",
  roleNames: ["NURSE"], displayPosition: "" as const, doctorCharge: "",
};

describe("validateUserForm", () => {
  it("accepts a valid nurse without a doctor charge", () => {
    expect(validateUserForm(valid, true)).toEqual({});
  });

  it("requires a doctor charge between 100 and 3000 only for doctors", () => {
    expect(validateUserForm({ ...valid, roleNames: ["DOCTOR"] }, true).doctorCharge).toBeDefined();
    expect(validateUserForm({ ...valid, roleNames: ["DOCTOR"], doctorCharge: "50" }, true).doctorCharge).toBeDefined();
    expect(validateUserForm({ ...valid, roleNames: ["DOCTOR"], doctorCharge: "1500" }, true)).toEqual({});
  });

  it("checks phone, email and roles like the backend", () => {
    const errors = validateUserForm({ ...valid, phone: "12345", email: "nope", roleNames: [] }, true);
    expect(Object.keys(errors).sort()).toEqual(["email", "phone", "roleNames"]);
  });

  it("does not check the username when editing (it cannot change)", () => {
    expect(validateUserForm({ ...valid, username: "x" }, false)).toEqual({});
  });
});
