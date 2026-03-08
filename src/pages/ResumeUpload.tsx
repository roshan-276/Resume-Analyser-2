import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Upload, ArrowLeft, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const ResumeUpload = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const extractTextFromFile = async (file: File): Promise<string> => {
    // For text files, read directly
    if (file.name.endsWith(".txt")) {
      return await file.text();
    }
    // For PDF/DOC files, convert to base64 and let AI handle it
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
    if (!file || !name || !email) {
      toast({ title: "Error", description: "Please fill all fields and upload a resume", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      // Upload file to storage
      const fileName = `${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage.from("resumes").upload(fileName, file);
      if (uploadError) throw uploadError;

      // Extract text / base64
      const resumeContent = await extractTextFromFile(file);
      const isBase64 = !file.name.endsWith(".txt");

      // Call AI analysis
      const { data: analysis, error: fnError } = await supabase.functions.invoke("analyze-resume", {
        body: { resumeText: resumeContent, userName: name, userEmail: email, isBase64 },
      });

      if (fnError) throw fnError;
      if (analysis.error) throw new Error(analysis.error);

      // Save to database - don't store raw file content, store the AI summary instead
      const { data: resume, error: dbError } = await supabase
        .from("resumes")
        .insert({
          user_name: name,
          user_email: email,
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

      <div className="flex items-center justify-center px-4 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-xl w-full p-10"
        >
          <h1 className="text-3xl font-serif font-bold text-primary text-center mb-8">
            Upload Your Resume
          </h1>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <Label htmlFor="name" className="text-card-foreground">Full Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="email" className="text-card-foreground">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="resume" className="text-card-foreground">Upload Resume (PDF/TXT)</Label>
              <div className="mt-1 flex items-center gap-3">
                <label className="flex items-center gap-2 px-4 py-2 border border-input rounded-lg cursor-pointer hover:bg-accent transition-colors">
                  <Upload className="w-4 h-4" />
                  <span className="text-sm">Choose File</span>
                  <input
                    id="resume"
                    type="file"
                    accept=".pdf,.txt,.doc,.docx"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <span className="text-sm text-muted-foreground">
                  {file ? file.name : "No file chosen"}
                </span>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {loading ? "Analyzing..." : "Submit & Analyze"}
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  );
};

export default ResumeUpload;
