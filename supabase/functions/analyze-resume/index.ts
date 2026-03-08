import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function extractJsonFromResponse(response: string): unknown {
  let cleaned = response.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  const jsonStart = cleaned.search(/[\{\[]/);
  const jsonEnd = cleaned.lastIndexOf(jsonStart !== -1 && cleaned[jsonStart] === "[" ? "]" : "}");
  if (jsonStart === -1 || jsonEnd === -1) throw new Error("No JSON found in response");
  cleaned = cleaned.substring(jsonStart, jsonEnd + 1);
  try {
    return JSON.parse(cleaned);
  } catch {
    cleaned = cleaned.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]").replace(/[\x00-\x1F\x7F]/g, "");
    return JSON.parse(cleaned);
  }
}

const systemPrompt = `You are a professional resume analyzer. You MUST carefully read and analyze the resume document provided.

CRITICAL INSTRUCTIONS:
1. Extract the candidate's FULL NAME exactly as written on the resume (usually at the top). Do NOT guess or invent a name.
2. Extract the candidate's EMAIL exactly as written on the resume.
3. Extract ALL technical skills, tools, frameworks, programming languages, databases, cloud platforms, and technologies ACTUALLY mentioned in the resume. Do NOT invent skills.
4. Identify strengths/soft skills demonstrated in the resume (leadership, teamwork, communication, problem-solving, etc.).
5. Provide a DETAILED professional summary (5-8 sentences) covering: their background, key expertise areas, years of experience if mentioned, notable achievements, domain knowledge, and career trajectory.
6. Provide 4-5 specific, actionable areas of improvement based on what's missing or weak.
7. Suggest 5 job titles that match the candidate's actual skills and experience level.

Return a JSON object with these exact fields:
- candidate_name: string (the exact name from the resume)
- candidate_email: string (the exact email from the resume, or "Not provided")
- ats_score: number 0-100
- technical_skills: array of strings (ONLY skills actually in the resume)
- soft_skills: array of strings (strengths demonstrated)
- experience_level: string ("Entry-level", "Mid-level", "Senior", or "Executive")
- areas_of_improvement: array of 4-5 strings
- recommended_jobs: array of 5 strings
- professional_summary: string (detailed 5-8 sentences)

Return ONLY valid JSON, no markdown code blocks.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { resumeText, isBase64 } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // Build message content - use multimodal for PDFs
    let userContent: any;

    if (isBase64 && resumeText) {
      // Send PDF as base64 data URL for Gemini's native PDF understanding
      userContent = [
        {
          type: "text",
          text: "Analyze this resume document thoroughly. Extract the candidate's exact name, email, all skills, experience, and provide a comprehensive analysis. Return the JSON as instructed."
        },
        {
          type: "image_url",
          image_url: {
            url: `data:application/pdf;base64,${resumeText}`
          }
        }
      ];
      console.log("Sending PDF as multimodal input to AI");
    } else {
      userContent = `Analyze this resume thoroughly. Extract the candidate's exact name, email, ALL skills, and provide a detailed analysis.\n\nResume Content:\n${(resumeText || "").substring(0, 10000)}`;
      console.log("Sending text resume to AI");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error("AI error:", response.status, t);
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited, please try again in a moment" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits in Settings → Workspace → Usage." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error("AI gateway error");
    }

    const data = await response.json();

    let analysis: any;
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall) {
      analysis = JSON.parse(toolCall.function.arguments);
    } else {
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("No response from AI");
      console.log("AI response preview:", content.substring(0, 200));
      analysis = extractJsonFromResponse(content);
    }

    const defaults = {
      candidate_name: analysis.candidate_name ?? "Unknown",
      candidate_email: analysis.candidate_email ?? "Not provided",
      ats_score: analysis.ats_score ?? 50,
      technical_skills: analysis.technical_skills ?? [],
      soft_skills: analysis.soft_skills ?? [],
      experience_level: analysis.experience_level ?? "Not determined",
      areas_of_improvement: analysis.areas_of_improvement ?? ["Upload a text-based resume for better analysis"],
      recommended_jobs: analysis.recommended_jobs ?? [],
      professional_summary: analysis.professional_summary ?? "Resume analysis completed.",
    };

    console.log("Analysis complete for:", defaults.candidate_name);

    return new Response(JSON.stringify(defaults), {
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
