import { Navigate } from "react-router-dom";
import { useHasAnyPermission } from "../../../hooks/usePermissions";
import { DOCTOR_PERMISSION, OWNER_PERMISSION } from "./DashboardPage";

/** After signing in: users who can see a dashboard land on it; everyone else keeps the Patients page. */
export default function HomeRedirect() {
  const canSeeDashboard = useHasAnyPermission([DOCTOR_PERMISSION, OWNER_PERMISSION]);
  return <Navigate to={canSeeDashboard ? "/dashboard" : "/patients"} replace />;
}
