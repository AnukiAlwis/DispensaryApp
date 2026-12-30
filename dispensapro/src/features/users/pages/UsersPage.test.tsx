import { Provider } from "react-redux";
import { fireEvent, render, screen, within } from "@testing-library/react";
import UsersPage from "./UsersPage";
import { useUsers } from "../hooks/useUsers";
import { UserResponseDto } from "../types";

jest.mock("../hooks/useUsers", () => ({ useUsers: jest.fn() }));
jest.mock("../../../utils/showSnackbar", () => ({ showSnackbar: jest.fn() }));

const base = { email: "x@example.com", phone: "0770000000", permissions: [], doctorCharge: null, tenantId: "t", createdAt: "", updatedAt: "" };
const users: UserResponseDto[] = [
  { ...base, id: "admin", username: "admin", fullName: "Clinic Admin", roles: ["ADMIN"], isActive: true, mustChangePassword: false },
  { ...base, id: "doc", username: "hemantha", fullName: "Dr. Hemantha", roles: ["DOCTOR"], doctorCharge: 1500, isActive: true, mustChangePassword: true },
  { ...base, id: "old", username: "drtest01", fullName: "Dr Test", roles: ["DOCTOR"], isActive: false, mustChangePassword: true },
];

const hook = {
  users,
  roles: [{ id: "r1", name: "DOCTOR", isSystem: true, permissions: [] }, { id: "r2", name: "NURSE", isSystem: true, permissions: [] }],
  loading: false,
  fetchUsers: jest.fn(),
  createUser: jest.fn(),
  updateUser: jest.fn(),
  resetPassword: jest.fn(),
  setActive: jest.fn(),
};

const renderPage = () => {
  (useUsers as jest.Mock).mockReturnValue(hook);
  const store = { getState: () => ({ user: { userDetails: { id: "admin" } } }), subscribe: () => () => undefined, dispatch: jest.fn() };
  render(<Provider store={store as never}><UsersPage /></Provider>);
};

const row = (name: string) => screen.getByText(name).closest("tr") as HTMLElement;

beforeEach(() => jest.clearAllMocks());

describe("UsersPage", () => {
  it("shows each user's status", () => {
    renderPage();
    expect(within(row("Clinic Admin")).getByText("Active")).toBeInTheDocument();
    expect(within(row("Dr. Hemantha")).getByText("Must change password")).toBeInTheDocument();
    expect(within(row("Dr Test")).getByText("Deactivated")).toBeInTheDocument();
  });

  it("offers Reactivate for a deactivated user and never Deactivate on the admin's own account", () => {
    renderPage();
    expect(screen.getByLabelText("Reactivate drtest01")).toBeInTheDocument();
    expect(screen.getByLabelText("Deactivate hemantha")).toBeInTheDocument();
    expect(screen.queryByLabelText("Deactivate admin")).not.toBeInTheDocument();
  });

  it("filters by search text", () => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("Search by name or username..."), { target: { value: "hemantha" } });
    expect(screen.queryByText("Clinic Admin")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1 of 3 users")).toBeInTheDocument();
  });

  it("shows the temporary password once after a confirmed reset", async () => {
    hook.resetPassword.mockResolvedValue("Xy7#kPq2mN4z");
    renderPage();
    fireEvent.click(screen.getByLabelText("Reset password of hemantha"));
    expect(screen.getByText(/gets a new temporary password and is signed out everywhere/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByTestId("temporary-password")).toHaveTextContent("Xy7#kPq2mN4z");
    expect(hook.resetPassword).toHaveBeenCalledWith("doc");
    expect(screen.getByText("Shown only once. The user must change it at first login.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByText("Xy7#kPq2mN4z")).not.toBeInTheDocument();
  });

  it("shows the doctor charge field only for doctors", () => {
    renderPage();
    fireEvent.click(screen.getByLabelText("Edit hemantha"));
    expect(screen.getByLabelText(/Doctor charge/)).toHaveValue(1500);
    fireEvent.click(screen.getByRole("button", { name: /Cancel/ }));

    fireEvent.click(screen.getByLabelText("Edit admin"));
    expect(screen.queryByLabelText(/Doctor charge/)).not.toBeInTheDocument();
  });
});
