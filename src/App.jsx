import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ManageDeliveryMen from "./pages/ManageDeliveryMen";
import AddDeliveryMan from "./pages/AddDeliveryMan";
import EditDeliveryMan from "./pages/EditDeliveryMan";
import CallLogs from "./pages/CallLogs";
import Trip from "./pages/Trip";
import Report from "./pages/Report";
import { ThemeProvider } from "./context/ThemeContext";
import ContactUs from "./pages/ContactUs";
import AdminPanel from "./pages/admin/AdminPanel";
import RequireRole from "./pages/admin/requireRole";
import ContactPublic from "./pages/admin/ContactPublic";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/help" element={<ContactPublic />} />

          <Route
            path="/dashboard"
            element={
              <RequireRole role="MANAGER">
                <Dashboard />
              </RequireRole>
            }
          />

          <Route
            path="/manage"
            element={
              <RequireRole role="MANAGER">
                <ManageDeliveryMen />
              </RequireRole>
            }
          />

          <Route path="/manage/add" element={<AddDeliveryMan />} />

          <Route path="/manage/edit/:id" element={<EditDeliveryMan />} />
          <Route path="/calls/:id" element={<CallLogs />} />
          <Route path="/trip/:id" element={<Trip />} />
          <Route
            path="/reports"
            element={
              <RequireRole role="MANAGER">
                <Report />
              </RequireRole>
            }
          />
          <Route path="/contact" element={<ContactUs />}  />

          <Route
            path="/admin"
            element={
              <RequireRole role="ADMIN">
                <AdminPanel />
              </RequireRole>
            }
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
