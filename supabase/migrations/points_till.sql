-- Caja integrada de Calificar Puntos: productos, ventas y gastos.
-- Solo agrega tablas y funciones nuevas: no cambia nada de lo que ya existe.
-- Correr DESPUÉS de points_program.sql.

create table if not exists till_products (
  id         uuid primary key default gen_random_uuid(),
  program_id uuid not null references loyalty_programs(id) on delete cascade,
  code       text,
  name       text not null,
  price      numeric not null check (price >= 0),
  category   text not null default 'Sin categoría',
  promo      text not null default '',
  fav        boolean not null default false,
  created_at timestamptz not null default now(),
  unique (program_id, code)
);
create index if not exists idx_till_products_program on till_products(program_id);

create table if not exists till_sales (
  id            uuid primary key default gen_random_uuid(),
  program_id    uuid not null references loyalty_programs(id) on delete cascade,
  branch_id     uuid,
  card_id       uuid references loyalty_cards(id) on delete set null,
  client_name   text,
  method        text not null,
  total         numeric not null,
  discount      numeric not null default 0,
  paid          numeric not null,
  points_earned numeric not null default 0,
  points_used   numeric not null default 0,
  items         jsonb not null default '[]',
  voided_at     timestamptz,
  created_by    uuid,
  created_at    timestamptz not null default now()
);
create index if not exists idx_till_sales_program_date on till_sales(program_id, created_at desc);

create table if not exists till_expenses (
  id         uuid primary key default gen_random_uuid(),
  program_id uuid not null references loyalty_programs(id) on delete cascade,
  branch_id  uuid,
  concept    text not null,
  amount     numeric not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index if not exists idx_till_expenses_program_date on till_expenses(program_id, created_at desc);

-- Sin políticas: nadie las lee ni escribe desde el navegador, solo el servidor de Calificar
alter table till_products enable row level security;
alter table till_sales    enable row level security;
alter table till_expenses enable row level security;

-- Una venta completa en un solo paso: puntos, venta e historial. Si algo falla no queda nada a medias.
-- Devuelve el saldo nuevo del cliente (0 si es sin DNI), o null si el saldo ya no alcanza.
create or replace function loyalty_till_sale(
  p_program uuid, p_branch uuid, p_card uuid, p_client text, p_method text,
  p_total numeric, p_discount numeric, p_paid numeric, p_earn numeric, p_use numeric,
  p_points_discount numeric, p_items jsonb, p_user uuid
) returns numeric
language plpgsql
as $$
declare
  v_balance numeric := 0;
begin
  if p_card is not null then
    v_balance := loyalty_points_sale(p_card, p_use, p_earn);
    if v_balance is null then
      return null;
    end if;
    if p_use > 0 then
      insert into loyalty_transactions (card_id, program_id, branch_id, type, amount, discount_amount, note, registered_by)
      values (p_card, p_program, p_branch, 'points', -p_use, p_points_discount, 'Canje de puntos', 'manual');
    end if;
    insert into loyalty_transactions (card_id, program_id, branch_id, type, amount, purchase_amount, note, registered_by)
    values (p_card, p_program, p_branch, 'points', p_earn, p_paid, 'Compra', 'manual');
  end if;

  insert into till_sales (program_id, branch_id, card_id, client_name, method, total, discount, paid, points_earned, points_used, items, created_by)
  values (p_program, p_branch, p_card, p_client, p_method, p_total, p_discount, p_paid, p_earn, p_use, p_items, p_user);

  return v_balance;
end;
$$;

-- Anular: marca la venta y devuelve los puntos como estaban. No borra nada y no se puede anular dos veces.
create or replace function loyalty_till_void(p_sale uuid, p_program uuid)
returns boolean
language plpgsql
as $$
declare
  s till_sales;
begin
  update till_sales set voided_at = now()
   where id = p_sale and program_id = p_program and voided_at is null
  returning * into s;
  if not found then
    return false;
  end if;
  if s.card_id is not null then
    update loyalty_cards
       set points = greatest(0, points - s.points_earned + s.points_used),
           total_visits = greatest(0, total_visits - 1),
           updated_at = now()
     where id = s.card_id;
    insert into loyalty_transactions (card_id, program_id, branch_id, type, amount, purchase_amount, note, registered_by)
    values (s.card_id, s.program_id, s.branch_id, 'points', s.points_used - s.points_earned, -s.paid, 'Venta anulada', 'manual');
  end if;
  return true;
end;
$$;

revoke execute on function loyalty_till_sale(uuid, uuid, uuid, text, text, numeric, numeric, numeric, numeric, numeric, numeric, jsonb, uuid) from public, anon, authenticated;
revoke execute on function loyalty_till_void(uuid, uuid) from public, anon, authenticated;
grant execute on function loyalty_till_sale(uuid, uuid, uuid, text, text, numeric, numeric, numeric, numeric, numeric, numeric, jsonb, uuid) to service_role;
grant execute on function loyalty_till_void(uuid, uuid) to service_role;
