-- ==========================================
-- Supabase PostgreSQL Schema & Setup Script
-- ==========================================
-- XCMG FSM & CRM System
-- Run this ENTIRE script in Supabase SQL Editor after resuming your project
-- ==========================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- 1. CUSTOMERS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    company TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT,
    location TEXT,
    active_contracts TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- 2. TECHNICIANS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS technicians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    specialization TEXT,
    city TEXT,
    rating NUMERIC(3,2) DEFAULT 5.0,
    status TEXT DEFAULT 'متاح',
    experience TEXT DEFAULT '5 سنوات خبرة',
    qualifications TEXT DEFAULT 'شهادة اعتماد فني معتمد من XCMG',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- 3. EQUIPMENT TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    serial TEXT UNIQUE NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    purchase_date DATE,
    warranty_months INT,
    warranty_status TEXT,
    failures_count INT DEFAULT 0,
    maintenance_count INT DEFAULT 0,
    last_visit DATE,
    assigned_technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'نشط',
    is_approved BOOLEAN DEFAULT true
);

-- Safe migrations for existing databases
ALTER TABLE technicians ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'متاح';
ALTER TABLE technicians ADD COLUMN IF NOT EXISTS experience TEXT DEFAULT '5 سنوات خبرة';
ALTER TABLE technicians ADD COLUMN IF NOT EXISTS qualifications TEXT DEFAULT 'شهادة اعتماد فني معتمد من XCMG';

ALTER TABLE equipment ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'نشط';
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT true;
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS price TEXT DEFAULT '0 ر.س';

-- ==========================================
-- 3.5 CITIES TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS cities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE cities DISABLE ROW LEVEL SECURITY;

INSERT INTO cities (name) VALUES ('الرياض'), ('جدة'), ('الدمام'), ('مكة المكرمة'), ('المدينة المنورة')
ON CONFLICT (name) DO NOTHING;


-- ==========================================
-- 4. TICKETS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name TEXT,
    equipment_name TEXT NOT NULL,
    serial TEXT NOT NULL,
    problem_type TEXT NOT NULL,
    urgency TEXT NOT NULL,
    description TEXT,
    creation_date DATE DEFAULT CURRENT_DATE,
    warranty_status TEXT,
    service_type TEXT,
    status TEXT NOT NULL DEFAULT 'جديد',
    assigned_technician TEXT,
    assigned_technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    location TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- 5. WAREHOUSE PARTS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS warehouse_parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_no TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT,
    stock INT DEFAULT 0,
    price TEXT,
    status TEXT DEFAULT 'متوفر'
);
ALTER TABLE warehouse_parts ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'متوفر';

-- ==========================================
-- 6. WAREHOUSE REQUESTS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS warehouse_requests (
    id TEXT PRIMARY KEY,
    ticket_id TEXT REFERENCES tickets(id) ON DELETE CASCADE,
    part_no TEXT NOT NULL,
    qty INT DEFAULT 1,
    priority TEXT DEFAULT 'عادية',
    technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    technician_name TEXT,
    status TEXT DEFAULT 'قيد المراجعة',
    warranty TEXT,
    date DATE DEFAULT CURRENT_DATE
);
ALTER TABLE warehouse_requests ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'قيد المراجعة';

-- ==========================================
-- 7. CHATS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS chats (
    id BIGSERIAL PRIMARY KEY,
    ticket_id TEXT REFERENCES tickets(id) ON DELETE CASCADE,
    sender_name TEXT NOT NULL,
    sender_role TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- 8. NOTIFICATIONS TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- REALTIME: Enable for key tables
-- ==========================================
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE tickets;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE chats;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE warehouse_requests;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- ==========================================
-- ROW LEVEL SECURITY: Disable for dev/testing
-- ==========================================
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE technicians DISABLE ROW LEVEL SECURITY;
ALTER TABLE equipment DISABLE ROW LEVEL SECURITY;
ALTER TABLE tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_parts DISABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE chats DISABLE ROW LEVEL SECURITY;
ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;

-- ==========================================
-- SEED DATA: Initial data for testing
-- ==========================================

-- Customers
INSERT INTO customers (name, company, phone, email, location, active_contracts) VALUES
('سليمان الفهد', 'شركة الفهد للمقاولات', '+966501234567', 's.fahad@alfahad.com', 'الرياض - طريق الملك فهد', 'عقد صيانة سنوي - سارٍ'),
('خالد الطويق', 'مؤسسة طويق للتطوير', '+966559876543', 'k.tuwaiq@tuwaiq.com', 'جدة - حي الحمراء', 'لا يوجد عقد نشط'),
('عبدالعزيز المستودعات', 'الشركة السعودية للمستودعات', '+966534448888', 'ops@saudiwarehouses.com', 'الدمام - المنطقة الصناعية الثانية', 'عقد صيانة نصف سنوي - سارٍ'),
('فيصل النجدي', 'شركة نجد للمشاريع', '+966567779999', 'f.najdi@najdprojects.com', 'الرياض - حي الياسمين', 'عقد صيانة سنوي - سارٍ')
ON CONFLICT (phone) DO NOTHING;

-- Technicians
INSERT INTO technicians (name, specialization, city, rating) VALUES
('محمد', 'ميكانيك ثقيل - حفارات', 'الرياض', 4.8),
('أحمد', 'أنظمة هيدروليك كهربائية', 'جدة', 4.9),
('أسعد', 'إلكترونيات التحكم والمحركات', 'الدمام', 4.5),
('بشار', 'صيانة عامة وتشغيل', 'الرياض', 4.7)
ON CONFLICT DO NOTHING;

-- Warehouse Parts
INSERT INTO warehouse_parts (part_no, name, category, stock, price) VALUES
('XCMG-PART-990', 'مضخة هيدروليك رئيسية', 'أنظمة الهيدروليك', 5, '12,500 ر.س'),
('XCMG-PART-124', 'ذراع ناقل الحركة', 'ناقل الحركة', 12, '4,200 ر.س'),
('XCMG-PART-332', 'فلتر زيت المحرك', 'صيانة دورية', 150, '180 ر.س'),
('XCMG-PART-401', 'مضخة مياه رئيسية', 'نظام التبريد', 8, '2,900 ر.س'),
('XCMG-PART-776', 'جنزير معدني كامل', 'الهيكل والحركة', 3, '22,000 ر.س')
ON CONFLICT (part_no) DO NOTHING;

-- Verify: Show all created tables
SELECT 
  table_name,
  (SELECT count(*) FROM information_schema.columns WHERE table_name = t.table_name AND table_schema = 'public') as column_count
FROM information_schema.tables t
WHERE table_schema = 'public' 
  AND table_type = 'BASE TABLE'
ORDER BY table_name;


-- ==========================================
-- 9. PROFILES TABLE (Role Mapping)
-- ==========================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'technician', 'customer')),
    name TEXT,
    company TEXT,
    phone TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Disable RLS on profiles for development/testing
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- ==========================================
-- 10. SETTINGS TABLE (Dynamic Branding Config)
-- ==========================================
CREATE TABLE IF NOT EXISTS settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name TEXT NOT NULL DEFAULT 'إتقان - ITQan',
    logo_url TEXT,
    favicon_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Disable RLS on settings for development/testing
ALTER TABLE settings DISABLE ROW LEVEL SECURITY;

-- Seed default settings
INSERT INTO settings (company_name, logo_url, favicon_url)
VALUES ('إتقان - ITQan', 'https://raw.githubusercontent.com/google/material-design-icons/master/png/action/build/2x_web/ic_build_black_48dp.png', '')
ON CONFLICT DO NOTHING;

-- ==========================================
-- 11. AUTH USER REGISTRATION SYNC TRIGGER
-- ==========================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role, name, company, phone)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'role', 'customer'),
    COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    COALESCE(new.raw_user_meta_data->>'company', ''),
    COALESCE(new.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO UPDATE 
  SET 
    email = EXCLUDED.email,
    name = COALESCE(EXCLUDED.name, public.profiles.name),
    company = COALESCE(EXCLUDED.company, public.profiles.company),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone);
  
  -- If role is customer, also insert into customers table
  IF COALESCE(new.raw_user_meta_data->>'role', 'customer') = 'customer' THEN
    INSERT INTO public.customers (id, name, company, phone, email, active_contracts)
    VALUES (
      new.id,
      COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
      COALESCE(new.raw_user_meta_data->>'company', 'شركة فردية'),
      COALESCE(new.raw_user_meta_data->>'phone', ''),
      new.email,
      'لا يوجد عقد نشط'
    )
    ON CONFLICT (phone) DO UPDATE
    SET 
      id = new.id, 
      email = new.email,
      name = COALESCE(EXCLUDED.name, public.customers.name),
      company = COALESCE(EXCLUDED.company, public.customers.company);
  END IF;

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

