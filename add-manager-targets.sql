ALTER TABLE public.documents ADD COLUMN target_manager_1 uuid REFERENCES public.profiles(id);
ALTER TABLE public.documents ADD COLUMN target_manager_2 uuid REFERENCES public.profiles(id);
ALTER TABLE public.documents ADD COLUMN target_manager_3 uuid REFERENCES public.profiles(id);
