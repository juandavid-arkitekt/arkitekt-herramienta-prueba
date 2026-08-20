# Herramienta de cálculo — Arkitekt

Prototipo de la herramienta con 3 datasets relacionados (Plantas, Rutas, Tarifas)
y un resultado calculado. Los datos quedan guardados en Supabase — el cliente
no tiene que volver a cargarlos en cada visita.

La fórmula de cálculo vive en `src/App.jsx` (función `resultados`, dentro de
`useMemo`) y no es visible ni editable desde la interfaz del cliente.

---

## 1. Crear la base de datos (Supabase — gratis)

1. Ve a [supabase.com](https://supabase.com) → crea una cuenta → **New project**.
2. Cuando el proyecto esté listo, ve a **SQL Editor** → **New query**.
3. Copia y pega el contenido de `supabase_setup.sql` (incluido en esta carpeta) → **Run**.
   Esto crea las 3 tablas, las llena con datos de ejemplo, y habilita el acceso.
4. Ve a **Project Settings → API**. Copia:
   - **Project URL** → esto es `VITE_SUPABASE_URL`
   - **anon public key** → esto es `VITE_SUPABASE_ANON_KEY`

## 2. Configurar el proyecto localmente (opcional, para probar antes de subir)

```bash
cd vercel-app
cp .env.example .env
# Edita .env y pega tu URL y anon key de Supabase

npm install
npm run dev
```

Abre el link que te da la terminal (normalmente `http://localhost:5173`).

## 3. Subir a GitHub

```bash
git init
git add .
git commit -m "Herramienta de cálculo inicial"
```

Crea un repositorio en GitHub (puede ser privado) y súbelo:

```bash
git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
git branch -M main
git push -u origin main
```

## 4. Desplegar en Vercel

1. Ve a [vercel.com](https://vercel.com) → **Add New → Project** → importa el repositorio de GitHub.
2. Vercel detecta automáticamente que es un proyecto Vite. No cambies nada del build.
3. Antes de darle "Deploy", ve a **Environment Variables** y agrega:
   - `VITE_SUPABASE_URL` → tu Project URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` → tu anon key de Supabase
4. Deploy. En ~1 minuto tienes un link tipo `tu-proyecto.vercel.app`.
5. (Opcional) En **Settings → Domains**, conecta tu dominio propio, ej.
   `herramienta.arkitektsc.com`.

## Notas importantes

- **La "anon key" de Supabase es pública por diseño** (viaja en el navegador del
  cliente) — el control de acceso real está en las políticas de Row Level
  Security del archivo `supabase_setup.sql`. Ahora mismo están abiertas
  (cualquiera con el link puede leer/escribir), lo cual es razonable para un
  link interno compartido solo con el cliente. Si más adelante necesitas login
  por usuario o niveles de permiso, dime y ajustamos las políticas.
- Cada vez que el cliente edita una celda, se guarda automáticamente en Supabase
  (con un pequeño retraso de medio segundo para no saturar la base con cada tecla).
- La carga masiva (pegar desde Excel o subir .csv/.xlsx) también escribe
  directo a Supabase — "Reemplazar tabla" borra las filas existentes primero.
- Plan gratuito de Supabase: 500MB de base de datos — muchísimo más que
  suficiente para este tipo de datasets tabulares.
