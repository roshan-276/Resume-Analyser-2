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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { resumeText, userName, userEmail, isBase64 } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // Build prompt based on input type
    let contentForAI: string;
    if (isBase64) {
      // For PDF files sent as base64, tell AI it's a base64-encoded document
      contentForAI = `Analyze this resume (the content is base64-encoded from a PDF file). Extract as much information as possible:\n\nName: ${userName}\nEmail: ${userEmail}\n\nBase64 content (first 5000 chars): ${resumeText.substring(0, 5000)}`;
    } else {
      contentForAI = `Analyze this resume:\n\nName: ${userName}\nEmail: ${userEmail}\n\n${resumeText}`;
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
Return ONLY valid JSON, no markdown code blocks.`,
          },
          {
            role: "user",
            content: contentForAI,
          },
        ],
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
    
    // Try tool_calls first, then fall back to content parsing
    let analysis: any;
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall) {
      analysis = JSON.parse(toolCall.function.arguments);
    } else {
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("No response from AI");
      analysis = extractJsonFromResponse(content);
    }

    // Validate required fields
    const defaults = {
      ats_score: analysis.ats_score ?? 50,
      technical_skills: analysis.technical_skills ?? [],
      soft_skills: analysis.soft_skills ?? [],
      experience_level: analysis.experience_level ?? "Not determined",
      areas_of_improvement: analysis.areas_of_improvement ?? ["Upload a text-based resume for better analysis"],
      recommended_jobs: analysis.recommended_jobs ?? [],
      professional_summary: analysis.professional_summary ?? "Resume analysis completed.",
    };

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
