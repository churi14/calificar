-- Puntos por compra (minimercados, despensas, kioscos): cada X pesos de compra suma Y puntos,
-- y cada Z puntos valen W pesos de descuento sobre el total. Convive con los sellos: es una sección aparte.
-- El saldo usa loyalty_cards.points y el historial loyalty_transactions (type = 'points'), que ya existían.

alter table loyalty_programs
  add column if not exists points_enabled       boolean not null default false,
  add column if not exists points_spend_step    integer not null default 1000 check (points_spend_step > 0),    -- cada cuántos pesos
  add column if not exists points_per_step      integer not null default 10   check (points_per_step > 0),      -- suma estos puntos
  add column if not exists points_redeem_points integer not null default 100  check (points_redeem_points > 0), -- cada cuántos puntos
  add column if not exists points_redeem_value  integer not null default 500  check (points_redeem_value > 0);  -- valen estos pesos

-- El cliente se busca por DNI
alter table loyalty_cards add column if not exists dni text;
create index if not exists idx_loyalty_cards_program_dni on loyalty_cards(program_id, dni);

-- Pesos descontados en un canje (la fila del canje lleva amount negativo = puntos usados)
alter table loyalty_transactions add column if not exists discount_amount numeric default null;

-- Una venta: descuenta los puntos usados y suma los ganados en un solo paso.
-- Devuelve el saldo nuevo, o null si el saldo no alcanza (o la tarjeta no existe): así dos cajas a la vez
-- no pueden gastar los mismos puntos.
create or replace function loyalty_points_sale(p_card uuid, p_use numeric, p_earn numeric)
returns numeric
language plpgsql
as $$
declare
  v_balance numeric;
begin
  if p_use < 0 or p_earn < 0 then
    return null;
  end if;
  update loyalty_cards
     set points = points - p_use + p_earn,
         total_visits = total_visits + 1,
         updated_at = now()
   where id = p_card
     and points >= p_use
  returning points into v_balance;
  return v_balance;
end;
$$;

-- Solo el servidor de Calificar puede llamarla (no el navegador de nadie)
revoke execute on function loyalty_points_sale(uuid, numeric, numeric) from public, anon, authenticated;
grant execute on function loyalty_points_sale(uuid, numeric, numeric) to service_role;
