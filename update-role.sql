-- Drop the existing constraint
ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;

-- Add the new constraint with 'admin' included
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('staff', 'manager', 'director', 'admin'));

-- Make existing directors admins so they don't lose access to User Management
UPDATE public.profiles SET role = 'admin' WHERE role = 'director';
