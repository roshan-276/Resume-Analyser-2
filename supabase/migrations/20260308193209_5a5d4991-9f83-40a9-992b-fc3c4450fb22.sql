-- Create resumes table
CREATE TABLE public.resumes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  resume_text TEXT,
  file_name TEXT,
  ats_score INTEGER,
  technical_skills TEXT[],
  soft_skills TEXT[],
  experience_level TEXT,
  areas_of_improvement TEXT[],
  recommended_jobs TEXT[],
  professional_summary TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can insert resumes" ON public.resumes FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can read resumes" ON public.resumes FOR SELECT USING (true);
CREATE POLICY "Anyone can update resumes" ON public.resumes FOR UPDATE USING (true);

-- Create interview_questions table
CREATE TABLE public.interview_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  resume_id UUID REFERENCES public.resumes(id) ON DELETE CASCADE,
  questions JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.interview_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can insert interview_questions" ON public.interview_questions FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can read interview_questions" ON public.interview_questions FOR SELECT USING (true);

-- Create chat_messages table
CREATE TABLE public.chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  resume_id UUID REFERENCES public.resumes(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can insert chat_messages" ON public.chat_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can read chat_messages" ON public.chat_messages FOR SELECT USING (true);

-- Storage bucket for resumes
INSERT INTO storage.buckets (id, name, public) VALUES ('resumes', 'resumes', true);
CREATE POLICY "Anyone can upload resumes" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'resumes');
CREATE POLICY "Anyone can read resume files" ON storage.objects FOR SELECT USING (bucket_id = 'resumes');