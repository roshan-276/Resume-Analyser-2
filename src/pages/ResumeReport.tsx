import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Download, Briefcase, TrendingUp, Award, AlertCircle, User, Code, Heart, BookOpen, MessageSquare, Search, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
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

const ScoreCircle = ({ score }: { score: number }) => {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? "hsl(var(--success))" : score >= 50 ? "hsl(40, 90%, 50%)" : "hsl(0, 84%, 60%)";

  return (
    <div className="relative w-44 h-44 mx-auto">
      <svg className="w-44 h-44 -rotate-90" viewBox="0 0 160 160">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="10" />
        <motion.circle
          cx="80" cy="80" r={radius} fill="none"
          stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-card-foreground">{score}</span>
        <span className="text-xs text-muted-foreground font-medium">out of 100</span>
      </div>
    </div>
  );
};

const SectionCard = ({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4 }}
    className="bg-accent/30 rounded-xl p-6 border border-border/50"
  >
    <div className="flex items-center gap-2 mb-4">
      <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <h3 className="text-lg font-serif font-semibold text-card-foreground">{title}</h3>
    </div>
    {children}
  </motion.div>
);

const SkillBadge = ({ skill, variant = "default" }: { skill: string; variant?: "default" | "strength" }) => (
  <span className={`inline-block px-3 py-1.5 rounded-full text-sm font-medium border ${
    variant === "strength"
      ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
      : "bg-primary/10 text-primary border-primary/20"
  }`}>
    {skill}
  </span>
);

const ResumeReport = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResume = async () => {
      if (!id) return;
      const { data, error } = await supabase.from("resumes").select("*").eq("id", id).single();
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

  const downloadFullSummaryPDF = () => {
    if (!resume) return;
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();

    // Header
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, pw, 35, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text("Resume Analysis Report", pw / 2, 18, { align: "center" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`${resume.user_name} • ${resume.user_email}`, pw / 2, 28, { align: "center" });

    // Accent line
    doc.setFillColor(59, 130, 246);
    doc.rect(0, 35, pw, 2, "F");

    let y = 48;

    const addSection = (title: string, color: number[]) => {
      if (y > ph - 30) { doc.addPage(); y = 20; }
      doc.setFillColor(color[0], color[1], color[2]);
      doc.roundedRect(15, y - 4, pw - 30, 9, 2, 2, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(title.toUpperCase(), 20, y + 2);
      y += 14;
    };

    const addText = (text: string) => {
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(text, 170);
      for (const line of lines) {
        if (y > ph - 20) { doc.addPage(); y = 20; }
        doc.text(line, 20, y);
        y += 5.5;
      }
      y += 3;
    };

    const addBullet = (text: string) => {
      if (y > ph - 20) { doc.addPage(); y = 20; }
      doc.setFillColor(59, 130, 246);
      doc.circle(22, y - 1.2, 1.2, "F");
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(text, 155);
      doc.text(lines, 27, y);
      y += lines.length * 5.5 + 2;
    };

    // ATS Score & Experience
    addSection("Overview", [37, 99, 235]);
    addText(`ATS Compatibility Score: ${resume.ats_score ?? "N/A"}/100`);
    addText(`Experience Level: ${resume.experience_level ?? "N/A"}`);

    // Professional Summary
    if (resume.professional_summary) {
      addSection("Professional Summary", [16, 185, 129]);
      addText(resume.professional_summary);
    }

    // Technical Skills
    if (resume.technical_skills?.length) {
      addSection("Technical Skills", [124, 58, 237]);
      resume.technical_skills.forEach(s => addBullet(s));
    }

    // Strengths (Soft Skills)
    if (resume.soft_skills?.length) {
      addSection("Strengths", [5, 150, 105]);
      resume.soft_skills.forEach(s => addBullet(s));
    }

    // Areas of Improvement
    if (resume.areas_of_improvement?.length) {
      addSection("Areas of Improvement", [225, 29, 72]);
      resume.areas_of_improvement.forEach(a => addBullet(a));
    }

    // Recommended Jobs
    if (resume.recommended_jobs?.length) {
      addSection("Recommended Job Roles", [217, 119, 6]);
      resume.recommended_jobs.forEach(j => addBullet(j));
    }

    // Footer
    doc.setFillColor(37, 99, 235);
    doc.rect(0, ph - 8, pw, 8, "F");

    doc.save(`${resume.user_name.replace(/\s+/g, "_")}_full_analysis.pdf`);
  };

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <div className="text-primary text-lg font-serif">Loading report...</div>
      </div>
    );
  }

  if (!resume) return null;

  const scoreLabel = (resume.ats_score || 0) >= 80 ? "Excellent" : (resume.ats_score || 0) >= 60 ? "Good" : (resume.ats_score || 0) >= 40 ? "Average" : "Needs Work";

  return (
    <div className="min-h-screen gradient-bg">
      <nav className="flex items-center px-8 py-4">
        <Button variant="ghost" onClick={() => navigate("/")} className="text-primary">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </nav>

      <div className="flex justify-center px-4 pb-12">
        <div className="max-w-4xl w-full space-y-6">
          {/* Header */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-8 text-center">
            <h1 className="text-4xl font-serif font-bold text-primary mb-1">Resume Evaluation Report</h1>
            <p className="text-muted-foreground">Comprehensive AI-powered analysis</p>
          </motion.div>

          {/* Candidate + Score Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="glass-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                  <User className="w-4 h-4 text-primary" />
                </div>
                <h2 className="text-lg font-serif font-semibold text-card-foreground">Candidate Details</h2>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-border/50">
                  <span className="text-muted-foreground text-sm">Name</span>
                  <span className="font-medium text-card-foreground">{resume.user_name}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-border/50">
                  <span className="text-muted-foreground text-sm">Email</span>
                  <span className="font-medium text-card-foreground text-sm">{resume.user_email}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-muted-foreground text-sm">Experience</span>
                  <span className="font-medium text-card-foreground">{resume.experience_level || "N/A"}</span>
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="glass-card p-6 flex flex-col items-center justify-center">
              <h2 className="text-lg font-serif font-semibold text-card-foreground mb-4">ATS Score</h2>
              <ScoreCircle score={resume.ats_score || 0} />
              <span className="mt-3 px-4 py-1 rounded-full text-sm font-semibold bg-primary/10 text-primary">{scoreLabel}</span>
            </motion.div>
          </div>

          {/* Professional Summary - Detailed */}
          {resume.professional_summary && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
                  <Award className="w-4 h-4 text-primary" />
                </div>
                <h2 className="text-lg font-serif font-semibold text-card-foreground">Professional Summary</h2>
              </div>
              <p className="text-card-foreground leading-relaxed text-sm">{resume.professional_summary}</p>
            </motion.div>
          )}

          {/* Skills Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {resume.technical_skills?.length ? (
              <SectionCard icon={Code} title="Technical Skills">
                <div className="flex flex-wrap gap-2">
                  {resume.technical_skills.map((s, i) => <SkillBadge key={i} skill={s} />)}
                </div>
              </SectionCard>
            ) : null}

            {resume.soft_skills?.length ? (
              <SectionCard icon={Shield} title="Strengths">
                <div className="flex flex-wrap gap-2">
                  {resume.soft_skills.map((s, i) => <SkillBadge key={i} skill={s} variant="strength" />)}
                </div>
              </SectionCard>
            ) : null}
          </div>

          {/* Areas of Improvement */}
          {resume.areas_of_improvement?.length ? (
            <SectionCard icon={AlertCircle} title="Areas of Improvement">
              <ul className="space-y-3">
                {resume.areas_of_improvement.map((a, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-1 w-5 h-5 rounded-full bg-destructive/15 text-destructive flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                    <span className="text-card-foreground text-sm leading-relaxed">{a}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}

          {/* Recommended Jobs */}
          {resume.recommended_jobs?.length ? (
            <SectionCard icon={Briefcase} title="Recommended Job Roles">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {resume.recommended_jobs.map((j, i) => (
                  <div key={i} className="flex items-center gap-2 p-3 rounded-lg bg-card/50 border border-border/50">
                    <TrendingUp className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-card-foreground text-sm font-medium">{j}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
          ) : null}

          {/* Actions */}
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-6">
            <h3 className="text-lg font-serif font-semibold text-card-foreground text-center mb-4">Next Steps</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <Button onClick={() => navigate(`/job-recommendations?resumeId=${id}`)} className="bg-primary text-primary-foreground hover:bg-primary/90">
                <Search className="w-4 h-4 mr-2" /> Find Jobs
              </Button>
              <Button onClick={() => navigate(`/interview-prep`)} variant="outline" className="text-primary border-primary/30">
                <BookOpen className="w-4 h-4 mr-2" /> Interview Prep
              </Button>
              <Button onClick={() => navigate(`/career-mentor?resumeId=${id}`)} variant="outline" className="text-primary border-primary/30">
                <MessageSquare className="w-4 h-4 mr-2" /> Career Mentor
              </Button>
              <Button onClick={downloadFullSummaryPDF} className="bg-green-600 text-white hover:bg-green-700">
                <Download className="w-4 h-4 mr-2" /> Full Summary
              </Button>
              <Button onClick={downloadFullSummaryPDF} variant="outline" className="text-primary border-primary/30">
                <Download className="w-4 h-4 mr-2" /> Download PDF
              </Button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default ResumeReport;
