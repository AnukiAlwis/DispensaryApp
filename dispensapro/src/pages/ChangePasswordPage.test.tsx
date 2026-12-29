import { Provider } from "react-redux";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ChangePasswordPage from "./ChangePasswordPage";
import { changePassword } from "../services/authApiService";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  Navigate: ({ to }: { to: string }) => <div>redirect:{to}</div>,
}), { virtual: true }); // Jest here cannot resolve the router package itself

const mockLogout = jest.fn();
jest.mock("../hooks/useAuth", () => ({ useAuth: () => ({ logout: mockLogout }) }));
jest.mock("../utils/showSnackbar", () => ({ showSnackbar: jest.fn() }));
jest.mock("../services/authApiService", () => ({
  changePassword: jest.fn(),
  toUserDetails: (u: unknown) => u,
}));

const user = {
  id: "u1", username: "hemantha", fullName: "Dr. Hemantha", email: "", phone: "", roles: ["DOCTOR"], permissions: [],
  mustChangePassword: true, passwordResetBy: "Clinic Admin", passwordResetAt: "2026-12-29T10:00:00",
};

const renderPage = (userDetails: object | null = user) => {
  const dispatch = jest.fn();
  const store = { getState: () => ({ user: { userDetails } }), subscribe: () => () => undefined, dispatch };
  render(<Provider store={store as never}><ChangePasswordPage /></Provider>);
  return dispatch;
};

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem("accessToken", "restricted");
});

describe("ChangePasswordPage", () => {
  it("says who reset the password", () => {
    renderPage();
    expect(screen.getByText(/Your password was reset by Clinic Admin on Dec 29, 2026/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("asks a new user to choose their own password", () => {
    renderPage({ ...user, passwordResetBy: undefined, passwordResetAt: undefined });
    expect(screen.getByText(/Choose your own password/)).toBeInTheDocument();
  });

  it("ticks the rules as the password is typed and enables saving only when all are met", () => {
    renderPage();
    const save = screen.getByRole("button", { name: "Change password" });
    type(/Temporary password/, "Temp#Pass12");
    type(/^New password/, "short");
    expect(save).toBeDisabled();
    const rules = screen.getByRole("list", { name: "Password rules" });
    expect(rules.querySelectorAll('[data-met="true"]').length).toBe(2); // lowercase, not the username

    type(/^New password/, "Brand#New22");
    expect(rules.querySelectorAll('[data-met="false"]').length).toBe(0);
    expect(save).toBeDisabled(); // not confirmed yet
    type(/Confirm new password/, "Brand#New2");
    expect(screen.getByText("The passwords do not match")).toBeInTheDocument();
    type(/Confirm new password/, "Brand#New22");
    expect(save).toBeEnabled();
  });

  it("saves the new session and goes to the start page", async () => {
    const response = { accessToken: "full", refreshToken: "r2", user: { ...user, mustChangePassword: false } };
    (changePassword as jest.Mock).mockResolvedValue(response);
    const dispatch = renderPage();

    type(/Temporary password/, "Temp#Pass12");
    type(/^New password/, "Brand#New22");
    type(/Confirm new password/, "Brand#New22");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/", { replace: true }));
    expect(changePassword).toHaveBeenCalledWith("Temp#Pass12", "Brand#New22");
    expect(localStorage.getItem("accessToken")).toBe("full");
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ payload: response.user }));
  });

  it("shows the backend's reason when the change is refused", async () => {
    (changePassword as jest.Mock).mockRejectedValue({ response: { data: { error: "Current password is incorrect" } } });
    renderPage();
    type(/Temporary password/, "Wrong#Pass1");
    type(/^New password/, "Brand#New22");
    type(/Confirm new password/, "Brand#New22");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Current password is incorrect")).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("sends a visitor without a session to login", () => {
    localStorage.removeItem("accessToken");
    renderPage(null);
    expect(screen.getByText("redirect:/login")).toBeInTheDocument();
  });
});
