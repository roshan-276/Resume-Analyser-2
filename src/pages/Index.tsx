import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { FileText, MessageSquare, BookOpen, PenTool, LogOut, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const features = [
  {
    icon: FileText,
    title: "Resume Analysis",
    description: "AI-powered resume evaluation with ATS scoring and detailed insights",
    path: "/upload",
  },
  {
    icon: BookOpen,
    title: "Interview Prep",
    description: "Get AI-generated interview questions tailored to your resume",
    path: "/interview-prep",
  },
  {
    icon: MessageSquare,
    title: "Career Mentor",
    description: "Chat with an AI mentor for personalized career guidance",
    path: "/career-mentor",
  },
  {
    icon: PenTool,
    title: "Resume Builder",
    description: "Generate a professional ATS-friendly resume from your details",
    path: "/resume-builder",
  },
];

interface IndexProps {
  isDark: boolean;
  toggleTheme: () => void;
}

const Index = ({ isDark, toggleTheme }: IndexProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Logged out", description: "You have been signed out" });
    navigate("/auth");
  };

  return (
    <div className="min-h-screen gradient-bg">
      <nav className="flex items-center justify-between px-8 py-4">
        <h2 className="font-serif text-xl font-bold text-primary">ResumeAI</h2>
        <div className="flex gap-3 items-center">
          {features.map((f) => (
            <Button
              key={f.path}
              variant="ghost"
              size="sm"
              onClick={() => navigate(f.path)}
              className="text-primary/80 hover:text-primary hover:bg-accent hidden md:inline-flex"
            >
              {f.title}
            </Button>
          ))}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full bg-card/80 backdrop-blur-sm border border-border hover:bg-accent transition-colors"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4 text-foreground" /> : <Moon className="w-4 h-4 text-foreground" />}
          </button>
          <Button variant="outline" size="sm" onClick={handleLogout} className="text-primary border-primary/30">
            <LogOut className="w-4 h-4 mr-1" /> Logout
          </Button>
        </div>
      </nav>

      <div className="flex flex-col items-center justify-center px-4 pt-16 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="glass-card max-w-4xl w-full p-12 text-center"
        >
          <h1 className="text-5xl font-serif font-bold text-primary mb-4">
            AI Resume Analyzer
          </h1>
          <p className="text-lg text-muted-foreground mb-8">
            Professional Resume Evaluation System
          </p>
          <Button
            size="lg"
            onClick={() => navigate("/upload")}
            className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 py-3 text-lg"
          >
            Start Analysis
          </Button>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl w-full mt-16 px-4">
          {features.map((feature, index) => (
            <motion.div
              key={feature.path}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 + index * 0.1 }}
              className="glass-card p-6 cursor-pointer hover:shadow-2xl transition-shadow"
              onClick={() => navigate(feature.path)}
            >
              <feature.icon className="w-10 h-10 text-primary mb-4" />
              <h3 className="font-serif text-xl font-semibold text-card-foreground mb-2">
                {feature.title}
              </h3>
              <p className="text-muted-foreground text-sm">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Index;
