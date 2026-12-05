-- =========================================================================
-- SQL SCHEMA UNTUK SUPABASE DATABASE (PHOTOBO STUDIO INVOICES & SETTINGS)
-- Salin dan jalankan script ini di menu "SQL Editor" pada dashboard Supabase Anda.
-- =========================================================================

-- 1. Buat Tabel Invoices
CREATE TABLE IF NOT EXISTS public.invoices (
    id TEXT PRIMARY KEY,
    "invoiceCode" TEXT NOT NULL,
    "invoiceDate" DATE NOT NULL,
    "docType" TEXT NOT NULL,
    "stageCode" TEXT DEFAULT '01',
    "sequenceNumber" TEXT DEFAULT '01',
    "methodCode" TEXT DEFAULT '02',
    "packageCode" TEXT DEFAULT '03',
    client JSONB NOT NULL DEFAULT '{}'::jsonb,
    event JSONB NOT NULL DEFAULT '{}'::jsonb,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    payments JSONB NOT NULL DEFAULT '[]'::jsonb,
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    "paymentMethod" TEXT DEFAULT 'BCA TRANSFER',
    "accountNumber" TEXT DEFAULT 'BCA 7045166686',
    "accountHolder" TEXT DEFAULT 'Sasiera Diva P',
    "hasStamp" BOOLEAN DEFAULT true,
    "paymentStatus" TEXT DEFAULT 'BELUM_BAYAR',
    notes TEXT DEFAULT '',
    "eventLinktree" JSONB DEFAULT NULL,
    "createdAt" TIMESTAMPTZ DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Pastikan kolom baru ditambahkan jika tabel sudah dibuat sebelumnya
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS "sequenceNumber" TEXT DEFAULT '01';
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS payments JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT DEFAULT 'BELUM_BAYAR';
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS "eventLinktree" JSONB DEFAULT NULL;

-- 2. Buat Tabel Pengaturan Studio (Opsional - agar paket & diskon ikut tersinkron)
CREATE TABLE IF NOT EXISTS public.studio_settings (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Aktifkan Row Level Security (RLS)
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_settings ENABLE ROW LEVEL SECURITY;

-- 4. Kebijakan Akses Publik Anonim (Read, Insert, Update, Delete)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'invoices' AND policyname = 'Public Read Invoices') THEN
    CREATE POLICY "Public Read Invoices" ON public.invoices FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'invoices' AND policyname = 'Public Insert Invoices') THEN
    CREATE POLICY "Public Insert Invoices" ON public.invoices FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'invoices' AND policyname = 'Public Update Invoices') THEN
    CREATE POLICY "Public Update Invoices" ON public.invoices FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'invoices' AND policyname = 'Public Delete Invoices') THEN
    CREATE POLICY "Public Delete Invoices" ON public.invoices FOR DELETE USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studio_settings' AND policyname = 'Public Read Settings') THEN
    CREATE POLICY "Public Read Settings" ON public.studio_settings FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studio_settings' AND policyname = 'Public Insert Settings') THEN
    CREATE POLICY "Public Insert Settings" ON public.studio_settings FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studio_settings' AND policyname = 'Public Update Settings') THEN
    CREATE POLICY "Public Update Settings" ON public.studio_settings FOR UPDATE USING (true);
  END IF;
END $$;

-- 5. Indeks untuk Pencarian Cepat
CREATE INDEX IF NOT EXISTS idx_invoices_code ON public.invoices ("invoiceCode");
CREATE INDEX IF NOT EXISTS idx_invoices_date ON public.invoices ("invoiceDate");
