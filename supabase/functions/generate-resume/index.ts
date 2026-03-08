import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { fullName, email, phone, summary, skills, experience, education, certifications } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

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
            content: `You are a professional resume writer. Generate an ATS-friendly resume in clean, well-structured markdown format. The resume should:
- Use clear section headers with ## for each section
- Include bullet points for experience and skills
- Be optimized for ATS scanning (use standard section names like "Professional Summary", "Skills", "Work Experience", "Education", "Certifications")
- Be concise and impactful
- Use action verbs and quantifiable achievements where possible
- Format contact info cleanly at the top
Return ONLY the resume as markdown. Do not wrap in code blocks.`,
          },
          {
            role: "user",
            content: `Generate a professional ATS-friendly resume with these details:
Name: ${fullName}
Email: ${email}
Phone: ${phone || "Not provided"}
Professional Summary: ${summary || "Not provided"}
Skills: ${skills || "Not provided"}
Experience: ${experience || "Not provided"}
Education: ${education || "Not provided"}
Certifications: ${certifications || "Not provided"}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("AI error:", response.status, errText);
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited. Please try again in a moment." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      throw new Error("AI error");
    }

    const data = await response.json();
    let resumeMarkdown = data.choices?.[0]?.message?.content || "";
    
    // Clean up any code block wrappers
    resumeMarkdown = resumeMarkdown.replace(/^```(?:markdown)?\s*/i, "").replace(/\s*```$/i, "").trim();

    if (!resumeMarkdown) {
      throw new Error("Failed to generate resume content");
    }

    return new Response(JSON.stringify({ resume: resumeMarkdown }), {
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
