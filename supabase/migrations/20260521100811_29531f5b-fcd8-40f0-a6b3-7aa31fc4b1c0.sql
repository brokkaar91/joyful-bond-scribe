CREATE TABLE public.daily_checkins (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  reading_id uuid REFERENCES public.readings(id) ON DELETE SET NULL,
  prompt text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own checkins"
ON public.daily_checkins FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own checkins"
ON public.daily_checkins FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own checkins"
ON public.daily_checkins FOR DELETE
USING (auth.uid() = user_id);

CREATE UNIQUE INDEX daily_checkins_user_day_idx
ON public.daily_checkins (user_id, ((created_at AT TIME ZONE 'UTC')::date));

CREATE INDEX daily_checkins_user_created_idx
ON public.daily_checkins (user_id, created_at DESC);