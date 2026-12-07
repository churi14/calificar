-- Puntos dobles: días de la semana en que cada compra suma el doble (0 = domingo). Solo agrega una columna.
alter table loyalty_programs add column if not exists points_double_days smallint[] not null default '{}';
