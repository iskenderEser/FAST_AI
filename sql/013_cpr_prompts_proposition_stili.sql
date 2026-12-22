-- cpr_prompts.stil alanına "proposition" değerini ekler.
ALTER TABLE public.cpr_prompts
  DROP CONSTRAINT IF EXISTS cpr_prompts_stil_check;

ALTER TABLE public.cpr_prompts
  ADD CONSTRAINT cpr_prompts_stil_check
  CHECK (stil IN ('temel', 'activist', 'reflector', 'theorist', 'pragmatist', 'recommendation', 'hasta_sikayeti', 'proposition'));
