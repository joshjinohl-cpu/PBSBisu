-- 1. Ensure user_types table and standard data
CREATE TABLE IF NOT EXISTS public.user_types (
    user_type_id SERIAL PRIMARY KEY,
    type_name TEXT NOT NULL UNIQUE,
    description TEXT
);

INSERT INTO public.user_types (user_type_id, type_name, description)
VALUES 
    (1, 'student', 'BISU Student'),
    (2, 'faculty', 'BISU Faculty Member'),
    (3, 'external', 'External Customer / Guest'),
    (4, 'staff', 'BISU Staff Member'),
    (5, 'admin', 'System Administrator')
ON CONFLICT (user_type_id) DO UPDATE 
SET type_name = EXCLUDED.type_name, description = EXCLUDED.description;

-- 2. Update users table structure
-- Add student_id if missing
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='student_id') THEN
        ALTER TABLE public.users ADD COLUMN student_id TEXT;
    END IF;
END $$;

-- Add user_type_id as foreign key if missing
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='user_type_id') THEN
        ALTER TABLE public.users ADD COLUMN user_type_id INTEGER REFERENCES public.user_types(user_type_id);
    END IF;
END $$;

-- 3. Inventory Log alignment
-- Add order_id to inventory_log if missing
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='inventory_log' AND column_name='order_id') THEN
        ALTER TABLE public.inventory_log ADD COLUMN order_id INTEGER REFERENCES public.orders(order_id);
    END IF;
END $$;

-- 4. Ensure Orders column is renamed (Safety check)
DO $$ 
BEGIN 
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customer_id') THEN
        ALTER TABLE public.orders RENAME COLUMN customer_id TO user_id;
    END IF;
END $$;

-- 5. Data Migration (Optional: Link existing roles to user_type_id if you want)
UPDATE public.users 
SET user_type_id = 1 
WHERE role = 'student' AND user_type_id IS NULL;

UPDATE public.users 
SET user_type_id = 2 
WHERE role = 'faculty' AND user_type_id IS NULL;

UPDATE public.users 
SET user_type_id = 3 
WHERE (role = 'external' OR role = 'customer') AND user_type_id IS NULL;

UPDATE public.users 
SET user_type_id = 4 
WHERE role = 'staff' AND user_type_id IS NULL;

UPDATE public.users 
SET user_type_id = 5 
WHERE role = 'admin' AND user_type_id IS NULL;
