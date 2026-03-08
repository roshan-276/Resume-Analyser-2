import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, PenTool, Download, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import jsPDF from "jspdf";

const ResumeBuilder = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [generatedResume, setGeneratedResume] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    summary: "",
    skills: "",
    experience: "",
    education: "",
    certifications: "",
  });

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName || !form.email) {
      toast({ title: "Error", description: "Please fill at least name and email", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-resume", { body: form });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.resume) throw new Error("No resume content received");
      setGeneratedResume(data.resume);
      toast({ title: "Success", description: "Resume generated!" });
    } catch (error: any) {
      console.error(error);
      toast({ title: "Error", description: error.message || "Failed to generate resume", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = () => {
    const doc = new jsPDF();
    const plainText = generatedResume.replace(/[#*_`]/g, "").replace(/\n{3,}/g, "\n\n");
    const lines = doc.splitTextToSize(plainText, 170);
    doc.setFontSize(11);
    let y = 20;
    lines.forEach((line: string) => {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, 20, y);
      y += 6;
    });
    doc.save(`${form.fullName.replace(/\s+/g, "_")}_resume.pdf`);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedResume);
    toast({ title: "Copied!", description: "Resume copied to clipboard" });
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
            <PenTool className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-serif font-bold text-primary">Resume Builder</h1>
          </div>
          <p className="text-center text-muted-foreground mb-8">
            Enter your details and let AI create a professional ATS-friendly resume
          </p>

          <form onSubmit={handleGenerate} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-card-foreground">Full Name *</Label>
                <Input value={form.fullName} onChange={(e) => updateField("fullName", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-card-foreground">Email *</Label>
                <Input type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-card-foreground">Phone</Label>
                <Input value={form.phone} onChange={(e) => updateField("phone", e.target.value)} className="mt-1" />
              </div>
            </div>

            <div>
              <Label className="text-card-foreground">Professional Summary</Label>
              <Textarea value={form.summary} onChange={(e) => updateField("summary", e.target.value)} placeholder="Brief summary of your career goals..." className="mt-1" rows={3} />
            </div>

            <div>
              <Label className="text-card-foreground">Skills (comma separated)</Label>
              <Textarea value={form.skills} onChange={(e) => updateField("skills", e.target.value)} placeholder="Python, JavaScript, Machine Learning..." className="mt-1" rows={2} />
            </div>

            <div>
              <Label className="text-card-foreground">Work Experience</Label>
              <Textarea value={form.experience} onChange={(e) => updateField("experience", e.target.value)} placeholder="Job title at Company (dates) - key responsibilities..." className="mt-1" rows={4} />
            </div>

            <div>
              <Label className="text-card-foreground">Education</Label>
              <Textarea value={form.education} onChange={(e) => updateField("education", e.target.value)} placeholder="Degree, University, Year..." className="mt-1" rows={2} />
            </div>

            <div>
              <Label className="text-card-foreground">Certifications</Label>
              <Textarea value={form.certifications} onChange={(e) => updateField("certifications", e.target.value)} placeholder="Any certifications or courses..." className="mt-1" rows={2} />
            </div>

            <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
              {loading ? "Generating Resume..." : "Generate ATS-Friendly Resume"}
            </Button>
          </form>
        </motion.div>

        {generatedResume && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card max-w-3xl w-full p-10 mt-8"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-serif font-semibold text-card-foreground">Generated Resume</h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={copyToClipboard}>
                  <Copy className="w-4 h-4 mr-1" /> Copy
                </Button>
                <Button size="sm" onClick={downloadPDF} className="bg-primary text-primary-foreground hover:bg-primary/90">
                  <Download className="w-4 h-4 mr-1" /> PDF
                </Button>
              </div>
            </div>
            <div className="prose prose-sm max-w-none bg-accent/20 rounded-xl p-6 text-card-foreground">
              <ReactMarkdown>{generatedResume}</ReactMarkdown>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ResumeBuilder;
