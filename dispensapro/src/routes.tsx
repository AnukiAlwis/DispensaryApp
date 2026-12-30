import { createBrowserRouter } from "react-router-dom";
import AppLayout from "../src/layouts/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";

// Feature pages
import PatientsPage from "../src/features/patients/pages/PatientsPage";
import VisitsPage from "../src/features/visits/pages/VisitsPage";
import ConsultsPage from "../src/features/consults/pages/ConsultsPage";
import MedicineManagementPage from "./features/pharmacy/pages/MedicineManagementPage";
import DistributorsPage from "./features/pharmacy/pages/DistributorsPage";
import SupplyManagementPage from "./features/pharmacy/pages/SupplyManagementPage";
import PrescriptionDispensingPage from "./features/dispensing/pages/PrescriptionDispensingPage";
import SettingsPage from "./features/settings/pages/SettingsPage";
import DashboardPage from "./features/dashboard/pages/DashboardPage";
import HomeRedirect from "./features/dashboard/pages/HomeRedirect";

// Auth pages
import LoginPage from "./pages/LoginPage";
import AccessDeniedPage from "./pages/AccessDeniedPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import UsersPage from "./features/users/pages/UsersPage";
import RoleManagement from "./features/users/components/RoleManagement";

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    // Outside the protected layout: a user who must change their password can reach nothing else
    path: "/change-password",
    element: <ChangePasswordPage />,
  },
  {
    path: "/access-denied",
    element: <AccessDeniedPage />,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ), // Protected layout with sidebar + top summary
    children: [
      { index: true, element: <HomeRedirect /> }, // First page the user may open: dashboard, patients, roles or users
      { path: "dashboard", element: <ProtectedRoute anyPermission={["DASHBOARD_DOCTOR_VIEW", "DASHBOARD_OWNER_VIEW"]}><DashboardPage /></ProtectedRoute> },
      { path: "patients", element: <ProtectedRoute requiredPermission="PATIENT_VIEW"><PatientsPage /></ProtectedRoute> },
      { path: "visits", element: <ProtectedRoute requiredPermission="VISIT_VIEW"><VisitsPage /></ProtectedRoute> },
      { path: "consults", element: <ProtectedRoute requiredPermission="CONSULT_VIEW"><ConsultsPage /></ProtectedRoute> },
      { path: "dispensing", element: <ProtectedRoute requiredPermission="PRESCRIPTION_VIEW"><PrescriptionDispensingPage /></ProtectedRoute> },

      { path: "pharmacy/medicine", element: <ProtectedRoute requiredPermission="PHARMACY_VIEW"><MedicineManagementPage /></ProtectedRoute> },
      { path: "pharmacy/distributors", element: <ProtectedRoute requiredPermission="PHARMACY_VIEW"><DistributorsPage /></ProtectedRoute> },
      { path: "pharmacy/supply", element: <ProtectedRoute requiredPermission="PHARMACY_VIEW"><SupplyManagementPage /></ProtectedRoute> },

      { path: "users", element: <ProtectedRoute requiredPermission="USER_MANAGE"><UsersPage /></ProtectedRoute> },
      { path: "roles", element: <ProtectedRoute requiredPermission="ROLE_MANAGE"><RoleManagement /></ProtectedRoute> },

      { path: "settings", element: <ProtectedRoute requiredPermission="CLINICAL_TERMS_MANAGE"><SettingsPage /></ProtectedRoute> },
    ],
  },
]);
