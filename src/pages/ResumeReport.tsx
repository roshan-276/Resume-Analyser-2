import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";

interface ResumeData {
  id: string;
  user_name: string;
  user_email: string;
  ats_score: number | null;
  technical_skills: string[] | null;
  soft_skills: string[] | null;
  experience_level: string | null;
  areas_of_improvement: string[] | null;
  recommended_jobs: string[] | null;
  professional_summary: string | null;
}

const ResumeReport = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResume = async () => {
      if (!id) return;
      const { data, error } = await supabase
        .from("resumes")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        toast({ title: "Error", description: "Resume not found", variant: "destructive" });
        navigate("/");
        return;
      }
      setResume(data as ResumeData);
      setLoading(false);
    };
    fetchResume();
  }, [id]);

  const downloadPDF = () => {
    if (!resume) return;
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text("Resume Evaluation Report", 105, 20, { align: "center" });
    doc.setFontSize(12);
    doc.text(`Candidate Name: ${resume.user_name}`, 20, 40);
    doc.text(`Resume Score: ${resume.ats_score}%`, 20, 50);
    doc.setFontSize(14);
    doc.text("Professional Summary:", 20, 70);
    doc.setFontSize(11);
    const summaryLines = doc.splitTextToSize(resume.professional_summary || "", 170);
    doc.text(summaryLines, 20, 80);
    let y = 80 + summaryLines.length * 6;
    if (resume.technical_skills?.length) {
      doc.setFontSize(14);
      doc.text("Technical Skills:", 20, y + 10);
      doc.setFontSize(11);
      resume.technical_skills.forEach((s, i) => doc.text(`• ${s}`, 25, y + 20 + i * 7));
      y += 20 + resume.technical_skills.length * 7;
    }
    if (resume.recommended_jobs?.length) {
      doc.setFontSize(14);
      doc.text("Recommended Jobs:", 20, y + 10);
      doc.setFontSize(11);
      resume.recommended_jobs.forEach((j, i) => doc.text(`• ${j}`, 25, y + 20 + i * 7));
    }
    doc.save("resume_summary.pdf");
  };

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <div className="text-primary text-lg">Loading report...</div>
      </div>
    );
  }

  if (!resume) return null;

  return (
    <div className="min-h-screen gradient-bg">
      <nav className="flex items-center px-8 py-4">
        <Button variant="ghost" onClick={() => navigate("/")} className="text-primary">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </nav>

      <div className="flex justify-center px-4 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-4xl w-full p-10"
        >
          <h1 className="text-4xl font-serif font-bold text-primary text-center mb-2">
            Resume Evaluation Report
          </h1>

          {/* Candidate Details */}
          <div className="text-center mt-6">
            <h2 className="text-2xl font-serif font-semibold text-card-foreground">Candidate Details</h2>
            <div className="section-divider" />
            <p className="text-card-foreground"><strong>Name:</strong> {resume.user_name}</p>
            <p className="text-card-foreground"><strong>Email:</strong> {resume.user_email}</p>
          </div>

          {/* Score */}
          <div className="mt-8 bg-accent/50 rounded-xl p-6">
            <h2 className="text-2xl font-serif font-semibold text-center text-card-foreground">
              Resume Score: {resume.ats_score}%
            </h2>
            <div className="section-divider" />
            <Progress value={resume.ats_score || 0} className="h-6 mt-4" />
          </div>

          {/* Professional Summary */}
          <div className="mt-8 text-center">
            <h2 className="text-2xl font-serif font-semibold text-card-foreground">Professional Summary</h2>
            <div className="section-divider" />

            {resume.technical_skills?.length ? (
              <div className="mt-4">
                <h3 className="text-lg font-semibold text-card-foreground">Technical Skills</h3>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  {resume.technical_skills.map((s, i) => (
                    <li key={i} className="text-card-foreground">{s}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {resume.soft_skills?.length ? (
              <div className="mt-4">
                <h3 className="text-lg font-semibold text-card-foreground">Soft Skills</h3>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  {resume.soft_skills.map((s, i) => (
                    <li key={i} className="text-card-foreground">{s}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {resume.experience_level ? (
              <div className="mt-4">
                <h3 className="text-lg font-semibold text-card-foreground">Experience Level</h3>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li className="text-card-foreground">{resume.experience_level}</li>
                </ul>
              </div>
            ) : null}

            {resume.areas_of_improvement?.length ? (
              <div className="mt-4">
                <h3 className="text-lg font-semibold text-card-foreground">Areas of Improvement</h3>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  {resume.areas_of_improvement.map((a, i) => (
                    <li key={i} className="text-card-foreground">{a}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {/* Recommended Jobs */}
          {resume.recommended_jobs?.length ? (
            <div className="mt-8 text-center">
              <h2 className="text-2xl font-serif font-semibold text-card-foreground">Recommended Job Roles</h2>
              <div className="section-divider" />
              <ul className="list-disc list-inside mt-4 space-y-1">
                {resume.recommended_jobs.map((j, i) => (
                  <li key={i} className="text-card-foreground">{j}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-8 text-center">
            <Button onClick={downloadPDF} className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Download className="w-4 h-4 mr-2" /> Download Summary (PDF)
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default ResumeReport;
