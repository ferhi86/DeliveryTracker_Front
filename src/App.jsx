import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Manage from "./pages/Manage";
import AddDeliveryMan from "./pages/AddDeliveryMan";
import EditDeliveryMan from "./pages/EditDeliveryMan";
import CallLogs from "./pages/CallLogs";
import Trip from "./pages/Trip";
import Report from "./pages/Report";
import { ThemeProvider } from "./context/ThemeContext";
import ContactUs from "./pages/ContactUs";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/manage" element={<Manage />} />
          <Route path="/manage/add" element={<AddDeliveryMan />} />
          <Route path="/manage/edit/:id" element={<EditDeliveryMan />} />
          <Route path="/calls/:id" element={<CallLogs />} />
          <Route path="/trip/:id" element={<Trip />} />
          <Route path="/reports" element={<Report />} />
          <Route path="/contact" element={<ContactUs />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
