import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Upload, ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const ResumeUpload = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const extractTextFromFile = async (file: File): Promise<string> => {
    if (file.name.endsWith(".txt")) {
      return await file.text();
    }
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast({ title: "Error", description: "Please upload a resume file", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const fileName = `${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage.from("resumes").upload(fileName, file);
      if (uploadError) throw uploadError;

      const resumeContent = await extractTextFromFile(file);
      const isBase64 = !file.name.endsWith(".txt");

      const { data: analysis, error: fnError } = await supabase.functions.invoke("analyze-resume", {
        body: { resumeText: resumeContent, isBase64 },
      });

      if (fnError) throw fnError;
      if (analysis.error) throw new Error(analysis.error);

      const { data: resume, error: dbError } = await supabase
        .from("resumes")
        .insert({
          user_name: analysis.candidate_name || "Unknown",
          user_email: analysis.candidate_email || "Not provided",
          resume_text: analysis.professional_summary || "Resume analyzed successfully",
          file_name: fileName,
          ats_score: analysis.ats_score,
          technical_skills: analysis.technical_skills,
          soft_skills: analysis.soft_skills,
          experience_level: analysis.experience_level,
          areas_of_improvement: analysis.areas_of_improvement,
          recommended_jobs: analysis.recommended_jobs,
          professional_summary: analysis.professional_summary,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      toast({ title: "Success", description: "Resume analyzed successfully!" });
      navigate(`/report/${resume.id}`);
    } catch (error: any) {
      console.error(error);
      toast({ title: "Error", description: error.message || "Failed to analyze resume", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen gradient-bg">
      <nav className="flex items-center px-8 py-4">
        <Button variant="ghost" onClick={() => navigate("/")} className="text-primary">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </nav>

      <div className="flex items-center justify-center px-4 pt-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-xl w-full p-10"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-primary/15 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-serif font-bold text-primary">Upload Your Resume</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Upload your resume and our AI will extract all details, analyze skills, and provide a comprehensive report.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                file ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-accent/30"
              }`}
              onClick={() => document.getElementById("resume-input")?.click()}
            >
              <Upload className={`w-10 h-10 mx-auto mb-3 ${file ? "text-primary" : "text-muted-foreground"}`} />
              {file ? (
                <>
                  <p className="text-card-foreground font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">{(file.size / 1024).toFixed(1)} KB • Click to change</p>
                </>
              ) : (
                <>
                  <p className="text-card-foreground font-medium">Click to upload your resume</p>
                  <p className="text-xs text-muted-foreground mt-1">Supports PDF, TXT, DOC, DOCX</p>
                </>
              )}
              <input
                id="resume-input"
                type="file"
                accept=".pdf,.txt,.doc,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </div>

            <Button
              type="submit"
              disabled={loading || !file}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 h-12 text-base"
            >
              {loading ? "Analyzing Resume..." : "Analyze Resume"}
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  );
};

export default ResumeUpload;
