import { Provider } from "react-redux";
import { render, screen } from "@testing-library/react";
import ProtectedRoute from "./ProtectedRoute";

jest.mock("react-router-dom", () => ({
  Navigate: ({ to }: { to: string }) => <div>redirect:{to}</div>,
}), { virtual: true }); // Jest here cannot resolve the router package itself
jest.mock("../services/authApiService", () => ({ getMe: jest.fn(), toUserDetails: (u: unknown) => u }));

const renderRoute = (userDetails: object, requiredPermission?: string) => {
  const store = { getState: () => ({ user: { userDetails } }), subscribe: () => () => undefined, dispatch: jest.fn() };
  render(
    <Provider store={store as never}>
      <ProtectedRoute requiredPermission={requiredPermission}><div>users screen</div></ProtectedRoute>
    </Provider>
  );
};

beforeEach(() => localStorage.setItem("accessToken", "token"));

describe("ProtectedRoute", () => {
  it("sends a user who must change their password to change it first", () => {
    renderRoute({ permissions: ["USER_MANAGE"], mustChangePassword: true }, "USER_MANAGE");
    expect(screen.getByText("redirect:/change-password")).toBeInTheDocument();
  });

  it("shows the Users screen only with USER_MANAGE", () => {
    renderRoute({ permissions: ["PATIENT_VIEW"] }, "USER_MANAGE");
    expect(screen.getByText("redirect:/access-denied")).toBeInTheDocument();
  });

  it("lets an admin in", () => {
    renderRoute({ permissions: ["USER_MANAGE"] }, "USER_MANAGE");
    expect(screen.getByText("users screen")).toBeInTheDocument();
  });
});
