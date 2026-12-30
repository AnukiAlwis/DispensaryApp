import { Navigate } from "react-router-dom";
import { useHasAnyPermission, useHasPermission } from "../../../hooks/usePermissions";
import { DOCTOR_PERMISSION, OWNER_PERMISSION } from "./DashboardPage";

/**
 * After signing in, open the first page the user may see: a dashboard, then Patients,
 * then Roles and Users (an admin manages accounts and sees no patients).
 */
export default function HomeRedirect() {
  const canSeeDashboard = useHasAnyPermission([DOCTOR_PERMISSION, OWNER_PERMISSION]);
  const canSeePatients = useHasPermission("PATIENT_VIEW");
  const canManageRoles = useHasPermission("ROLE_MANAGE");
  const canManageUsers = useHasPermission("USER_MANAGE");

  const target = canSeeDashboard ? "/dashboard"
    : canSeePatients ? "/patients"
    : canManageRoles ? "/roles"
    : canManageUsers ? "/users"
    : "/access-denied";
  return <Navigate to={target} replace />;
}
