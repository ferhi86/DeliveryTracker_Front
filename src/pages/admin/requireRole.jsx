import { Navigate } from "react-router-dom";

export default function RequireRole({ role, children }) {
  const token = localStorage.getItem("token");
  const current = localStorage.getItem("role");

  if (!token) return <Navigate to="/login" replace />;
  if (current !== role)
    return (
      <Navigate to={current === "ADMIN" ? "/admin" : "/dashboard"} replace />
    );

  return children;
}
