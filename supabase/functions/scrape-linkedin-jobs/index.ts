const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { skills, recommendedJobs, experienceLevel } = await req.json();

    if (!skills || skills.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Skills are required to search for jobs" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const apiKey = Deno.env.get("FIRECRAWL_API_KEY");
    if (!apiKey) {
      console.error("FIRECRAWL_API_KEY not configured");
      return new Response(
        JSON.stringify({ success: false, error: "Firecrawl connector not configured. Please connect Firecrawl in Settings." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build search queries based on skills and recommended jobs
    const topSkills = skills.slice(0, 5).join(", ");
    const jobTitles = (recommendedJobs || []).slice(0, 3);
    
    // Search for jobs using top skills and recommended job titles
    const searchQueries = [
      ...jobTitles.map((title: string) => `${title} jobs hiring ${experienceLevel || ""}`),
      `${topSkills} developer jobs`,
    ].slice(0, 3);

    console.log("Searching for jobs with queries:", searchQueries);

    const allJobs: any[] = [];

    for (const query of searchQueries) {
      try {
        const response = await fetch("https://api.firecrawl.dev/v1/search", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: `site:linkedin.com/jobs ${query}`,
            limit: 5,
            scrapeOptions: {
              formats: ["markdown"],
              onlyMainContent: true,
            },
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          console.error("Firecrawl search error:", response.status, data);
          if (response.status === 402) {
            return new Response(
              JSON.stringify({ success: false, error: "Firecrawl credits exhausted. Please upgrade your plan." }),
              { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          continue;
        }

        if (data.data && Array.isArray(data.data)) {
          for (const result of data.data) {
            allJobs.push({
              title: result.title || "Job Posting",
              url: result.url || "",
              description: result.description || "",
              content: (result.markdown || "").substring(0, 500),
              source: "LinkedIn",
              matchedQuery: query,
            });
          }
        }
      } catch (err) {
        console.error("Error searching query:", query, err);
        continue;
      }
    }

    // Now use AI to match and rank jobs against the resume
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    let rankedJobs = allJobs;

    if (allJobs.length > 0) {
      try {
        const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash-lite",
            messages: [
              {
                role: "system",
                content: `You are a job matching expert. Given a candidate's skills and scraped job listings, rank and enhance the listings with match scores and reasons. Return a JSON array of objects with: title, company, location, url, description, matchScore (0-100), matchReason (1 sentence why this is a good match). Return ONLY valid JSON array.`,
              },
              {
                role: "user",
                content: `Candidate skills: ${skills.join(", ")}\nExperience: ${experienceLevel}\nPreferred roles: ${jobTitles.join(", ")}\n\nJob listings found:\n${JSON.stringify(allJobs.slice(0, 15), null, 2)}`,
              },
            ],
          }),
        });

        if (aiResponse.ok) {
          const aiData = await aiResponse.json();
          const content = aiData.choices?.[0]?.message?.content || "";
          try {
            let cleaned = content.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
            const start = cleaned.indexOf("[");
            const end = cleaned.lastIndexOf("]");
            if (start !== -1 && end !== -1) {
              rankedJobs = JSON.parse(cleaned.substring(start, end + 1));
            }
          } catch {
            console.error("Failed to parse AI ranking, using raw results");
          }
        }
      } catch (err) {
        console.error("AI ranking error:", err);
      }
    }

    // Sort by match score if available
    rankedJobs.sort((a: any, b: any) => (b.matchScore || 0) - (a.matchScore || 0));

    console.log(`Found ${rankedJobs.length} job matches`);

    return new Response(
      JSON.stringify({
        success: true,
        jobs: rankedJobs.slice(0, 10),
        totalFound: allJobs.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to search jobs";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
