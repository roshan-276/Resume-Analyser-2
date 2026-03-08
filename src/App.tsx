import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import ResumeUpload from "./pages/ResumeUpload";
import ResumeReport from "./pages/ResumeReport";
import InterviewPrep from "./pages/InterviewPrep";
import CareerMentor from "./pages/CareerMentor";
import ResumeBuilder from "./pages/ResumeBuilder";
import JobRecommendations from "./pages/JobRecommendations";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children, session }: { children: React.ReactNode; session: Session | null }) => {
  if (!session) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const App = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("theme") === "dark";
    }
    return false;
  });

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      localStorage.setItem("theme", next ? "dark" : "light");
      return next;
    });
  };

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDark]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <div className="text-primary text-lg font-serif">Loading...</div>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={session ? <Navigate to="/" replace /> : <Auth isDark={isDark} toggleTheme={toggleTheme} />} />
            <Route path="/reset-password" element={<ResetPassword isDark={isDark} toggleTheme={toggleTheme} />} />
            <Route path="/" element={<ProtectedRoute session={session}><Index isDark={isDark} toggleTheme={toggleTheme} /></ProtectedRoute>} />
            <Route path="/upload" element={<ProtectedRoute session={session}><ResumeUpload /></ProtectedRoute>} />
            <Route path="/report/:id" element={<ProtectedRoute session={session}><ResumeReport /></ProtectedRoute>} />
            <Route path="/interview-prep" element={<ProtectedRoute session={session}><InterviewPrep /></ProtectedRoute>} />
            <Route path="/career-mentor" element={<ProtectedRoute session={session}><CareerMentor /></ProtectedRoute>} />
            <Route path="/resume-builder" element={<ProtectedRoute session={session}><ResumeBuilder /></ProtectedRoute>} />
            <Route path="/job-recommendations" element={<ProtectedRoute session={session}><JobRecommendations /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
