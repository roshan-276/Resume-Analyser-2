import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Upload, BookOpen, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Question {
  question: string;
  category: string;
  tip: string;
}

const InterviewPrep = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [showTip, setShowTip] = useState<number | null>(null);

  const handleGenerate = async () => {
    if (!file) {
      toast({ title: "Error", description: "Please upload your resume first", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const resumeText = await file.text();

      const { data, error } = await supabase.functions.invoke("generate-interview-questions", {
        body: {
          resumeText,
          skills: [],
          experienceLevel: "Not specified",
        },
      });

      if (error) throw error;
      setQuestions(data.questions || []);
      toast({ title: "Success", description: "Interview questions generated!" });
    } catch (error: any) {
      console.error(error);
      toast({ title: "Error", description: error.message || "Failed to generate questions", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const categoryColors: Record<string, string> = {
    technical: "bg-primary/20 text-primary",
    behavioral: "bg-accent text-accent-foreground",
    situational: "bg-secondary text-secondary-foreground",
    experience: "bg-muted text-muted-foreground",
  };

  return (
    <div className="min-h-screen gradient-bg">
      <nav className="flex items-center px-8 py-4">
        <Button variant="ghost" onClick={() => navigate("/")} className="text-primary">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </nav>

      <div className="flex flex-col items-center px-4 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-3xl w-full p-10"
        >
          <div className="flex items-center gap-3 justify-center mb-6">
            <BookOpen className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-serif font-bold text-primary">Interview Preparation</h1>
          </div>
          <p className="text-center text-muted-foreground mb-8">
            Upload your resume and get AI-generated interview questions to practice
          </p>

          <div className="flex flex-col items-center gap-4">
            <div>
              <Label className="text-card-foreground">Upload Resume</Label>
              <label className="flex items-center gap-2 px-4 py-2 border border-input rounded-lg cursor-pointer hover:bg-accent transition-colors mt-1">
                <Upload className="w-4 h-4" />
                <span className="text-sm">{file ? file.name : "Choose File"}</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.doc,.docx"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={loading || !file}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {loading ? "Generating Questions..." : "Generate Interview Questions"}
            </Button>
          </div>
        </motion.div>

        {questions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card max-w-3xl w-full p-10 mt-8"
          >
            <h2 className="text-2xl font-serif font-semibold text-card-foreground mb-6 text-center">
              Practice Questions
            </h2>
            <div className="space-y-4">
              {questions.map((q, i) => (
                <div key={i} className="bg-accent/30 rounded-xl p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-semibold text-card-foreground">Q{i + 1}.</span>
                        <Badge className={categoryColors[q.category] || "bg-muted text-muted-foreground"}>
                          {q.category}
                        </Badge>
                      </div>
                      <p className="text-card-foreground">{q.question}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowTip(showTip === i ? null : i)}
                      className="text-primary shrink-0"
                    >
                      <Lightbulb className="w-4 h-4" />
                    </Button>
                  </div>
                  {showTip === i && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="mt-3 p-3 bg-card rounded-lg border border-border"
                    >
                      <p className="text-sm text-muted-foreground">
                        <strong>💡 Tip:</strong> {q.tip}
                      </p>
                    </motion.div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default InterviewPrep;
