import { Navigate, Route, BrowserRouter, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CashFlow } from "./pages/CashFlow";
import { CreditLine } from "./pages/CreditLine";
import { Login } from "./pages/Login";
import { Measures } from "./pages/Measures";
import { PnL } from "./pages/PnL";
import { Scenarios } from "./pages/Scenarios";

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Layout />
              </PrivateRoute>
            }
          >
            <Route index element={<Navigate to="/pnl" replace />} />
            <Route path="pnl" element={<PnL />} />
            <Route path="measures" element={<Measures />} />
            <Route path="cashflow" element={<CashFlow />} />
            <Route path="scenarios" element={<Scenarios />} />
            <Route path="credit-line" element={<CreditLine />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
