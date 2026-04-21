import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState } from "react";
import { ManagerDashboard } from "./components/ManagerDashboard";
import { LandingPage } from "./pages/LandingPage";
import { AuthPage } from "./pages/AuthPage";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { Toaster } from "@/components/ui/toaster";
import { Button } from "@/components/ui/button";
import { Loader2, LogOut, Copy, Check } from "lucide-react";

function DashboardApp() {
  const [copied, setCopied] = useState(false);
  const { user, isLoading, logout } = useAuth();

  const copyInviteCode = () => {
    if (user?.organization?.invite_code) {
      navigator.clipboard.writeText(user.organization.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    // Redirect to new unified auth page
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="min-h-screen">
      {/* Top bar with user info and logout */}
      <div className="bg-primary text-primary-foreground px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium">{user.name}</span>
          <span className="text-primary-foreground/60">({user.email})</span>
          <span className="bg-primary-foreground/20 px-2 py-0.5 rounded text-xs uppercase">
            {user.role}
          </span>
          {user.organization && (
            <span className="text-primary-foreground/80">
              • {user.organization.name}
            </span>
          )}
          {user.role === "admin" && user.organization?.invite_code && (
            <span className="flex items-center gap-1 bg-primary-foreground/20 px-2 py-0.5 rounded ml-2">
              <span className="text-xs">Invite:</span>
              <code className="font-mono font-bold text-xs">{user.organization.invite_code}</code>
              <button
                onClick={copyInviteCode}
                className="hover:bg-primary-foreground/30 p-0.5 rounded ml-1 transition-colors"
                title="Copy invite code"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-green-300" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          className="text-primary-foreground hover:bg-primary-foreground/20"
        >
          <LogOut className="h-4 w-4 mr-1" />
          Logout
        </Button>
      </div>

      <ManagerDashboard />
      <Toaster />
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/dashboard" element={<DashboardApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

