import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Search, Briefcase, ExternalLink, TrendingUp, MapPin, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Job {
  title: string;
  company?: string;
  location?: string;
  url: string;
  description: string;
  matchScore?: number;
  matchReason?: string;
  source?: string;
}

const JobRecommendations = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resumeId = searchParams.get("resumeId");
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [resumeData, setResumeData] = useState<any>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (resumeId) {
      supabase
        .from("resumes")
        .select("*")
        .eq("id", resumeId)
        .single()
        .then(({ data }) => {
          if (data) setResumeData(data);
        });
    }
  }, [resumeId]);

  const searchJobs = async () => {
    if (!resumeData) {
      toast({ title: "Error", description: "No resume data found. Please analyze a resume first.", variant: "destructive" });
      return;
    }

    setLoading(true);
    setSearched(true);
    try {
      const { data, error } = await supabase.functions.invoke("scrape-linkedin-jobs", {
        body: {
          skills: [...(resumeData.technical_skills || []), ...(resumeData.soft_skills || [])],
          recommendedJobs: resumeData.recommended_jobs || [],
          experienceLevel: resumeData.experience_level || "Entry-level",
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setJobs(data.jobs || []);
      toast({
        title: "Search Complete",
        description: `Found ${data.jobs?.length || 0} matching job opportunities!`,
      });
    } catch (error: any) {
      console.error(error);
      toast({ title: "Error", description: error.message || "Failed to search jobs", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "bg-green-100 text-green-800 border-green-200";
    if (score >= 60) return "bg-yellow-100 text-yellow-800 border-yellow-200";
    return "bg-orange-100 text-orange-800 border-orange-200";
  };

  return (
    <div className="min-h-screen gradient-bg">
      <nav className="flex items-center px-8 py-4">
        <Button variant="ghost" onClick={() => navigate(-1)} className="text-primary">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </nav>

      <div className="flex flex-col items-center px-4 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card max-w-4xl w-full p-8 text-center"
        >
          <div className="flex items-center gap-3 justify-center mb-4">
            <Briefcase className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-serif font-bold text-primary">Job Recommendations</h1>
          </div>
          <p className="text-muted-foreground mb-6">
            AI-powered job matching based on your resume skills and experience
          </p>

          {resumeData && (
            <div className="mb-6 text-left bg-accent/30 rounded-xl p-4">
              <p className="text-sm text-muted-foreground mb-2">Searching based on:</p>
              <div className="flex flex-wrap gap-2">
                {(resumeData.technical_skills || []).slice(0, 8).map((s: string, i: number) => (
                  <span key={i} className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                    {s}
                  </span>
                ))}
                {(resumeData.technical_skills || []).length > 8 && (
                  <span className="px-2 py-1 rounded-full text-xs font-medium text-muted-foreground">
                    +{(resumeData.technical_skills || []).length - 8} more
                  </span>
                )}
              </div>
            </div>
          )}

          <Button
            onClick={searchJobs}
            disabled={loading || !resumeData}
            size="lg"
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {loading ? (
              <>Scraping LinkedIn Jobs...</>
            ) : (
              <>
                <Search className="w-4 h-4 mr-2" /> Find Matching Jobs on LinkedIn
              </>
            )}
          </Button>

          {!resumeData && (
            <p className="mt-4 text-sm text-destructive">
              No resume data found. Please go back and analyze a resume first.
            </p>
          )}
        </motion.div>

        {/* Job Results */}
        {searched && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl w-full mt-8 space-y-4"
          >
            {jobs.length === 0 && !loading ? (
              <div className="glass-card p-8 text-center">
                <p className="text-muted-foreground">No matching jobs found. Try analyzing a resume with more detailed skills.</p>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-serif font-semibold text-card-foreground text-center mb-4">
                  {jobs.length} Matching Opportunities
                </h2>
                {jobs.map((job, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="glass-card p-6"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-semibold text-card-foreground">{job.title}</h3>
                          {job.matchScore && (
                            <Badge className={`${getScoreColor(job.matchScore)} border`}>
                              {job.matchScore}% Match
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mb-3">
                          {job.company && (
                            <span className="flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5" /> {job.company}
                            </span>
                          )}
                          {job.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" /> {job.location}
                            </span>
                          )}
                          {job.source && (
                            <span className="flex items-center gap-1">
                              <TrendingUp className="w-3.5 h-3.5" /> {job.source}
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-card-foreground line-clamp-2 mb-2">
                          {job.description}
                        </p>

                        {job.matchReason && (
                          <p className="text-xs text-primary italic">
                            💡 {job.matchReason}
                          </p>
                        )}
                      </div>

                      {job.url && (
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0"
                        >
                          <Button variant="outline" size="sm" className="text-primary border-primary/30">
                            <ExternalLink className="w-4 h-4 mr-1" /> View
                          </Button>
                        </a>
                      )}
                    </div>
                  </motion.div>
                ))}
              </>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default JobRecommendations;
