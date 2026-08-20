-- Ejecuta este script en Supabase: Dashboard → SQL Editor → New query → Run

create table plantas (
  id bigint generated always as identity primary key,
  nombre text,
  ciudad text,
  created_at timestamptz default now()
);

create table rutas (
  id bigint generated always as identity primary key,
  origen text,
  destino text,
  distancia_km numeric default 0,
  tipo_vehiculo text,
  created_at timestamptz default now()
);

create table tarifas (
  id bigint generated always as identity primary key,
  tipo_vehiculo text,
  costo_por_km numeric default 0,
  cargo_fijo numeric default 0,
  created_at timestamptz default now()
);

-- Datos de ejemplo iniciales (opcional, puedes borrarlos y cargar los reales desde la app)
insert into plantas (nombre, ciudad) values
  ('Planta Mosquera', 'Mosquera'),
  ('Planta Girón', 'Girón');

insert into rutas (origen, destino, distancia_km, tipo_vehiculo) values
  ('Mosquera', 'Bogotá', 32, 'Turbo'),
  ('Girón', 'Bucaramanga', 18, 'Sencillo'),
  ('Mosquera', 'Medellín', 415, 'Tractomula');

insert into tarifas (tipo_vehiculo, costo_por_km, cargo_fijo) values
  ('Turbo', 4200, 35000),
  ('Sencillo', 3600, 28000),
  ('Tractomula', 5800, 90000);

-- Row Level Security: habilitado con una política abierta de lectura/escritura.
-- Esto es apropiado para un link interno compartido con el cliente (nadie fuera
-- del link tiene acceso a la URL/clave). Si más adelante quieres login por usuario
-- o distintos niveles de permiso, aquí es donde se ajusta.
alter table plantas enable row level security;
alter table rutas enable row level security;
alter table tarifas enable row level security;

create policy "acceso abierto plantas" on plantas for all using (true) with check (true);
create policy "acceso abierto rutas" on rutas for all using (true) with check (true);
create policy "acceso abierto tarifas" on tarifas for all using (true) with check (true);
