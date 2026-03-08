import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, PenTool, Download, Copy, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import jsPDF from "jspdf";

const themes = [
  { id: "modern-blue", name: "Modern Blue", primary: "#2563eb", secondary: "#1e40af", accent: "#3b82f6", bg: "#eff6ff", text: "#1e293b" },
  { id: "emerald-pro", name: "Emerald Pro", primary: "#059669", secondary: "#047857", accent: "#10b981", bg: "#ecfdf5", text: "#1e293b" },
  { id: "royal-purple", name: "Royal Purple", primary: "#7c3aed", secondary: "#6d28d9", accent: "#8b5cf6", bg: "#f5f3ff", text: "#1e293b" },
  { id: "sunset-coral", name: "Sunset Coral", primary: "#e11d48", secondary: "#be123c", accent: "#f43f5e", bg: "#fff1f2", text: "#1e293b" },
  { id: "ocean-teal", name: "Ocean Teal", primary: "#0d9488", secondary: "#0f766e", accent: "#14b8a6", bg: "#f0fdfa", text: "#1e293b" },
  { id: "golden-amber", name: "Golden Amber", primary: "#d97706", secondary: "#b45309", accent: "#f59e0b", bg: "#fffbeb", text: "#1e293b" },
];

const ResumeBuilder = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [generatedResume, setGeneratedResume] = useState("");
  const [selectedTheme, setSelectedTheme] = useState(themes[0]);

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
    const theme = selectedTheme;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Helper to convert hex to RGB
    const hexToRgb = (hex: string) => {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return { r, g, b };
    };

    const primary = hexToRgb(theme.primary);
    const secondary = hexToRgb(theme.secondary);
    const accent = hexToRgb(theme.accent);
    const bgColor = hexToRgb(theme.bg);
    const textColor = hexToRgb(theme.text);

    // Background
    doc.setFillColor(bgColor.r, bgColor.g, bgColor.b);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    // Header bar
    doc.setFillColor(primary.r, primary.g, primary.b);
    doc.rect(0, 0, pageWidth, 42, "F");

    // Name
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text(form.fullName || "Your Name", 20, 20);

    // Contact info
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const contact = [form.email, form.phone].filter(Boolean).join("  |  ");
    doc.text(contact, 20, 32);

    // Accent line
    doc.setFillColor(accent.r, accent.g, accent.b);
    doc.rect(0, 42, pageWidth, 3, "F");

    // Parse markdown sections
    const lines = generatedResume.split("\n");
    let y = 55;

    const addNewPageIfNeeded = () => {
      if (y > pageHeight - 25) {
        doc.addPage();
        doc.setFillColor(bgColor.r, bgColor.g, bgColor.b);
        doc.rect(0, 0, pageWidth, pageHeight, "F");
        // Side accent bar on continuation pages
        doc.setFillColor(accent.r, accent.g, accent.b);
        doc.rect(0, 0, 4, pageHeight, "F");
        y = 20;
      }
    };

    for (const line of lines) {
      addNewPageIfNeeded();

      if (line.startsWith("## ") || line.startsWith("# ")) {
        // Section header
        y += 4;
        const headerText = line.replace(/^#+\s*/, "");
        
        // Section header background
        doc.setFillColor(secondary.r, secondary.g, secondary.b);
        doc.roundedRect(15, y - 5, pageWidth - 30, 10, 2, 2, "F");
        
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text(headerText.toUpperCase(), 20, y + 2);
        y += 14;
      } else if (line.startsWith("- ") || line.startsWith("• ") || line.startsWith("* ")) {
        // Bullet point
        const bulletText = line.replace(/^[-•*]\s*/, "");
        doc.setTextColor(textColor.r, textColor.g, textColor.b);
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        
        // Colored bullet
        doc.setFillColor(accent.r, accent.g, accent.b);
        doc.circle(22, y - 1.5, 1.5, "F");
        
        const wrapped = doc.splitTextToSize(bulletText, 150);
        doc.text(wrapped, 28, y);
        y += wrapped.length * 5 + 2;
      } else if (line.startsWith("**") && line.endsWith("**")) {
        // Bold text
        const boldText = line.replace(/\*\*/g, "");
        doc.setTextColor(secondary.r, secondary.g, secondary.b);
        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.text(boldText, 20, y);
        y += 7;
      } else if (line.trim()) {
        // Regular text
        const cleanLine = line.replace(/[*_`]/g, "");
        doc.setTextColor(textColor.r, textColor.g, textColor.b);
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const wrapped = doc.splitTextToSize(cleanLine, 170);
        doc.text(wrapped, 20, y);
        y += wrapped.length * 5 + 1;
      } else {
        y += 3;
      }
    }

    // Footer bar
    doc.setFillColor(primary.r, primary.g, primary.b);
    doc.rect(0, pageHeight - 8, pageWidth, 8, "F");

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
            Enter your details, pick a theme, and let AI create a colorful professional resume
          </p>

          {/* Theme Picker */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <Palette className="w-5 h-5 text-primary" />
              <Label className="text-card-foreground font-semibold text-base">Choose Theme</Label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {themes.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => setSelectedTheme(theme)}
                  className={`relative p-3 rounded-xl border-2 transition-all duration-200 text-left ${
                    selectedTheme.id === theme.id
                      ? "border-primary ring-2 ring-primary/30 scale-[1.02]"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex gap-1">
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: theme.primary }} />
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: theme.accent }} />
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: theme.bg }} />
                    </div>
                  </div>
                  <span className="text-xs font-medium text-card-foreground">{theme.name}</span>
                  {selectedTheme.id === theme.id && (
                    <div className="absolute top-1 right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                      <span className="text-[10px] text-primary-foreground">✓</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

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

            <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 h-12 text-base">
              {loading ? "Generating Resume..." : "Generate Colorful Resume"}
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
              <div>
                <h2 className="text-2xl font-serif font-semibold text-card-foreground">Generated Resume</h2>
                <p className="text-xs text-muted-foreground mt-1">Theme: {selectedTheme.name}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={copyToClipboard}>
                  <Copy className="w-4 h-4 mr-1" /> Copy
                </Button>
                <Button size="sm" onClick={downloadPDF} className="bg-primary text-primary-foreground hover:bg-primary/90">
                  <Download className="w-4 h-4 mr-1" /> PDF
                </Button>
              </div>
            </div>

            {/* Preview with theme colors */}
            <div
              className="rounded-xl p-6 border-2 overflow-hidden"
              style={{ backgroundColor: selectedTheme.bg, borderColor: selectedTheme.accent }}
            >
              {/* Preview header bar */}
              <div className="rounded-lg p-4 mb-4" style={{ backgroundColor: selectedTheme.primary }}>
                <h3 className="text-xl font-bold text-white">{form.fullName}</h3>
                <p className="text-white/80 text-sm">{[form.email, form.phone].filter(Boolean).join(" | ")}</p>
              </div>
              <div className="h-1 rounded-full mb-4" style={{ backgroundColor: selectedTheme.accent }} />
              
              <div className="prose prose-sm max-w-none" style={{ color: selectedTheme.text }}>
                {generatedResume.split("\n").map((line, i) => {
                  if (line.startsWith("## ") || line.startsWith("# ")) {
                    return (
                      <div key={i} className="rounded-md px-3 py-1.5 my-3 font-bold text-white text-sm uppercase tracking-wide" style={{ backgroundColor: selectedTheme.secondary }}>
                        {line.replace(/^#+\s*/, "")}
                      </div>
                    );
                  }
                  if (line.startsWith("- ") || line.startsWith("• ") || line.startsWith("* ")) {
                    return (
                      <div key={i} className="flex items-start gap-2 ml-2 my-1">
                        <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: selectedTheme.accent }} />
                        <span className="text-sm">{line.replace(/^[-•*]\s*/, "").replace(/[*_`]/g, "")}</span>
                      </div>
                    );
                  }
                  if (line.trim()) {
                    return <p key={i} className="text-sm my-1">{line.replace(/[*_`#]/g, "")}</p>;
                  }
                  return <div key={i} className="h-2" />;
                })}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ResumeBuilder;
