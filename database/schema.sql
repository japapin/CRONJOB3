-- Tabela de Produtos
CREATE TABLE public.produtos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  sku text NOT NULL UNIQUE,
  asin text,
  titulo text,
  url text,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Tabela de Coletas
CREATE TABLE public.coletas (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id uuid REFERENCES public.produtos(id) ON DELETE CASCADE,
  preco numeric(10,2),
  seller text,
  prime boolean DEFAULT false,
  buy_box boolean DEFAULT false,
  frete numeric(10,2),
  disponibilidade text,
  data_coleta timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Tabela de Logs
CREATE TABLE public.logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id uuid REFERENCES public.produtos(id) ON DELETE SET NULL,
  erro text NOT NULL,
  stack text,
  data timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Políticas de RLS (Opcional, mas recomendado deixar habilitado para segurança)
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coletas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logs ENABLE ROW LEVEL SECURITY;

-- Permitir acesso total para a role service_role (que o backend vai usar)
CREATE POLICY "Enable all for service-role" ON public.produtos FOR ALL USING (true);
CREATE POLICY "Enable all for service-role" ON public.coletas FOR ALL USING (true);
CREATE POLICY "Enable all for service-role" ON public.logs FOR ALL USING (true);
