import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { resumeText, userName, userEmail } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a professional resume analyzer. Analyze the resume and return a JSON object with these fields:
- ats_score: number 0-100 (ATS compatibility score)
- technical_skills: array of strings
- soft_skills: array of strings  
- experience_level: string (e.g. "Entry-level", "Mid-level", "Senior")
- areas_of_improvement: array of strings (3 suggestions)
- recommended_jobs: array of strings (5 job titles)
- professional_summary: string (brief professional summary)
Return ONLY valid JSON, no markdown.`,
          },
          {
            role: "user",
            content: `Analyze this resume:\n\nName: ${userName}\nEmail: ${userEmail}\n\n${resumeText}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "analyze_resume",
              description: "Return structured resume analysis",
              parameters: {
                type: "object",
                properties: {
                  ats_score: { type: "number" },
                  technical_skills: { type: "array", items: { type: "string" } },
                  soft_skills: { type: "array", items: { type: "string" } },
                  experience_level: { type: "string" },
                  areas_of_improvement: { type: "array", items: { type: "string" } },
                  recommended_jobs: { type: "array", items: { type: "string" } },
                  professional_summary: { type: "string" },
                },
                required: ["ats_score", "technical_skills", "soft_skills", "experience_level", "areas_of_improvement", "recommended_jobs", "professional_summary"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "analyze_resume" } },
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error("AI error:", response.status, t);
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited, try again later" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    const analysis = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(analysis), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
