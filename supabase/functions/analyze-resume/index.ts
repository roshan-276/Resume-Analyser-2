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

function extractTextFromPdfRaw(raw: string): string {
  const textParts: string[] = [];
  const parenRegex = /\(([^)]{2,})\)/g;
  let match;
  while ((match = parenRegex.exec(raw)) !== null) {
    const text = match[1]
      .replace(/\\n/g, " ")
      .replace(/\\r/g, " ")
      .replace(/\\\\/g, "\\")
      .replace(/\\[()]/g, "")
      .trim();
    if (text.length > 1 && /[a-zA-Z]/.test(text)) {
      textParts.push(text);
    }
  }
  if (textParts.length < 10) {
    const asciiRegex = /[A-Za-z][A-Za-z0-9\s,.\-@:\/]{5,}/g;
    while ((match = asciiRegex.exec(raw)) !== null) {
      const text = match[0].trim();
      if (text.length > 5 && !textParts.includes(text)) {
        textParts.push(text);
      }
    }
  }
  return textParts.join("\n");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { resumeText, isBase64 } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    let cleanText = resumeText || "";
    
    if (isBase64) {
      try {
        const decoded = atob(resumeText);
        const extracted = extractTextFromPdfRaw(decoded);
        if (extracted.length > 50) {
          cleanText = extracted;
          console.log("Extracted text from PDF:", cleanText.substring(0, 200));
        } else {
          cleanText = `This is a base64-encoded PDF resume. Please analyze based on the available information and provide a thorough assessment.`;
          console.log("Could not extract text from PDF, using fallback");
        }
      } catch (e) {
        console.error("Base64 decode error:", e);
        cleanText = resumeText.substring(0, 3000);
      }
    }

    const contentForAI = `Analyze this resume thoroughly. Extract the candidate's name, email, ALL skills, and provide a DETAILED professional summary.\n\nResume Content:\n${cleanText.substring(0, 8000)}`;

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
            content: `You are a professional resume analyzer. Analyze the resume content carefully and extract ALL information directly from the resume.

IMPORTANT INSTRUCTIONS:
1. Extract the candidate's NAME and EMAIL directly from the resume content.
2. Extract the EXACT technical skills, tools, frameworks, and technologies mentioned. Do NOT invent skills.
3. Provide a DETAILED professional summary (5-8 sentences) covering: their background, key expertise areas, years of experience if mentioned, notable achievements, domain knowledge, and career trajectory.
4. List specific strengths as soft skills based on what the resume demonstrates.
5. Provide detailed, specific areas of improvement with actionable suggestions.

Return a JSON object with these fields:
- candidate_name: string (extracted from the resume, or "Unknown" if not found)
- candidate_email: string (extracted from the resume, or "Not provided" if not found)
- ats_score: number 0-100 (ATS compatibility score)
- technical_skills: array of strings (ONLY skills actually mentioned - programming languages, frameworks, tools, databases, cloud platforms, methodologies, etc.)
- soft_skills: array of strings (strengths demonstrated in the resume - leadership, communication, problem-solving, etc.)
- experience_level: string ("Entry-level", "Mid-level", "Senior", or "Executive")
- areas_of_improvement: array of 4-5 strings (specific, actionable improvement suggestions based on what's missing or weak in the resume)
- recommended_jobs: array of 5 strings (job titles matching the candidate's actual skills)
- professional_summary: string (DETAILED 5-8 sentence professional summary based on resume content)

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
    
    let analysis: any;
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall) {
      analysis = JSON.parse(toolCall.function.arguments);
    } else {
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("No response from AI");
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
