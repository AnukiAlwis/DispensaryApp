import { render, screen } from "@testing-library/react";
import HomeRedirect from "./HomeRedirect";

jest.mock(
  "react-router-dom",
  () => ({ Navigate: ({ to }: { to: string }) => <div data-testid="navigate">{to}</div> }),
  { virtual: true }
);

jest.mock("./DashboardPage", () => ({
  DOCTOR_PERMISSION: "DASHBOARD_DOCTOR_VIEW",
  OWNER_PERMISSION: "DASHBOARD_OWNER_VIEW",
}));

let mockGranted: string[] = [];
jest.mock("../../../hooks/usePermissions", () => ({
  useHasPermission: (p: string) => mockGranted.includes(p),
  useHasAnyPermission: (ps: string[]) => ps.some((p) => mockGranted.includes(p)),
}));

const landing = (permissions: string[]) => {
  mockGranted = permissions;
  render(<HomeRedirect />);
  return screen.getByTestId("navigate").textContent;
};

describe("HomeRedirect", () => {
  it("sends a doctor to the dashboard", () => {
    expect(landing(["DASHBOARD_DOCTOR_VIEW", "PATIENT_VIEW"])).toBe("/dashboard");
  });

  it("sends a nurse to Patients", () => {
    expect(landing(["PATIENT_VIEW", "VISIT_VIEW"])).toBe("/patients");
  });

  it("sends an admin, who sees no patients, to Roles", () => {
    expect(landing(["USER_MANAGE", "ROLE_MANAGE", "USER_VIEW"])).toBe("/roles");
  });

  it("sends someone who can only manage users to Users", () => {
    expect(landing(["USER_MANAGE"])).toBe("/users");
  });

  it("shows access denied when the user may open none of these pages", () => {
    expect(landing([])).toBe("/access-denied");
  });
});
