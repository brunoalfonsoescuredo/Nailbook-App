# 💅 NailBook — Supabase Edition

Aplicación completa de producción. Backend (Express + TypeScript) + Frontend (React + TypeScript), **conectados 100% a Supabase**.

## 🗂️ Estructura

```
nailbook-supabase/
├── backend/                    # API REST (Express)
│   ├── src/
│   │   ├── server.ts           ← Punto de entrada
│   │   ├── routes/index.ts     ← Todos los endpoints
│   │   ├── controllers/
│   │   │   ├── salon.controller.ts
│   │   │   ├── booking.controller.ts
│   │   │   └── subscription.controller.ts
│   │   ├── middleware/
│   │   │   ├── auth.ts         ← Verifica JWT de Supabase
│   │   │   └── errors.ts
│   │   ├── services/
│   │   │   ├── supabase.ts     ← Clientes Admin + Public
│   │   │   └── email.service.ts
│   │   └── types/database.ts   ← Tipos TypeScript de la BD
│   ├── supabase-migration.sql  ← ⭐ EJECUTAR ESTO PRIMERO
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
└── frontend/                   # React App (Vite + Tailwind)
    ├── src/
    │   ├── App.tsx             ← Router + Providers
    │   ├── main.tsx
    │   ├── index.css
    │   ├── lib/
    │   │   └── supabase.ts     ← Cliente Supabase público
    │   ├── store/
    │   │   └── authStore.ts    ← Auth con Zustand
    │   ├── services/
    │   │   └── api.ts          ← Todas las llamadas API + Supabase directo
    │   ├── components/ui/
    │   │   ├── ClientLayout.tsx
    │   │   ├── SalonLayout.tsx
    │   │   └── PrivateRoute.tsx
    │   └── pages/
    │       ├── auth/           ← Login, Register, Callback
    │       ├── client/         ← Search, SalonDetail, Booking, MyBookings
    │       └── salon/          ← Dashboard, Subscription
    ├── .env.example
    ├── package.json
    ├── vite.config.ts
    └── tailwind.config.js
```

---

## ⚡ SETUP RÁPIDO (15 minutos)

### 1️⃣ Crear proyecto en Supabase

1. Ve a [https://supabase.com](https://supabase.com) → New project
2. Anota tu **Project URL** y **API keys** (en Settings → API)
3. En el **SQL Editor**, pega y ejecuta **todo** `backend/supabase-migration.sql`

Esto crea:
- ✅ Tablas (profiles, salons, services, bookings, reviews, ...)
- ✅ Row Level Security (RLS) configurado
- ✅ Triggers automáticos (ratings, timestamps, perfil al registrarse)
- ✅ Funciones SQL (búsqueda geoespacial, disponibilidad)
- ✅ Storage buckets (salon-images, avatars)

---

### 2️⃣ Configurar el Backend

```bash
cd backend
cp .env.example .env
```

Edita `.env` con tus valores:

```env
SUPABASE_URL=https://xxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbG...
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...  # Settings → API → service_role

STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_BASIC_PRICE_ID=price_...
STRIPE_PREMIUM_PRICE_ID=price_...

RESEND_API_KEY=re_...
FROM_EMAIL=noreply@tudominio.com
FRONTEND_URL=http://localhost:5173
```

```bash
npm install
npm run dev
# → API en http://localhost:3000
```

---

### 3️⃣ Configurar el Frontend

```bash
cd frontend
cp .env.example .env
```

Edita `.env`:

```env
VITE_SUPABASE_URL=https://xxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbG...

VITE_API_URL=http://localhost:3000/api
VITE_GOOGLE_MAPS_API_KEY=AIza...  # Opcional
```

```bash
npm install
npm run dev
# → App en http://localhost:5173
```

---

### 4️⃣ Configurar OAuth de Google (opcional)

En Supabase Dashboard → Authentication → Providers → Google:
1. Activa Google
2. Copia la **Callback URL** que te da Supabase
3. Crea credenciales en [Google Cloud Console](https://console.cloud.google.com)
4. Pega Client ID y Secret en Supabase

---

## 🌐 Deploy a Producción

### Backend → Railway

```bash
npm install -g @railway/cli
cd backend
railway login
railway init
railway up

# Configura variables de entorno en el dashboard de Railway
```

### Frontend → Vercel

```bash
npm install -g vercel
cd frontend
vercel --prod

# En Vercel dashboard → Settings → Environment Variables:
# VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_URL
```

---

## 🏗️ Arquitectura Supabase

```
┌──────────────────────────────────────────────────────────┐
│                  FRONTEND (React + Vite)                  │
│                                                           │
│  useAuthStore → supabase.auth.*  (login, Google OAuth)    │
│  api.ts       → supabase.*       (reviews, favorites,     │
│                                   notifications, storage) │
│  api.ts       → axios → Backend  (salons, bookings,       │
│                                   subscriptions)          │
└──────────────────────┬───────────────────────────────────┘
                       │ JWT Token (auto en cada request)
                       ▼
┌──────────────────────────────────────────────────────────┐
│               BACKEND (Express + TypeScript)              │
│                                                           │
│  middleware/auth.ts → supabaseAdmin.auth.getUser(token)   │
│  controllers/*.ts   → supabaseAdmin.from(tabla).*         │
│  subscription.ts    → Stripe API                          │
│  email.service.ts   → Resend API                         │
└──────────────────────┬───────────────────────────────────┘
                       │ Service Role Key (admin access)
                       ▼
┌──────────────────────────────────────────────────────────┐
│                    SUPABASE                               │
│                                                           │
│  auth.users          ← Login / OAuth / Magic links        │
│  profiles            ← Perfil extendido del usuario       │
│  salons              ← Salones con RLS                    │
│  services            ← Servicios de cada salón            │
│  bookings            ← Reservas con RLS                   │
│  reviews             ← Valoraciones públicas              │
│  notifications       ← Notificaciones por usuario         │
│  storage             ← Imágenes (salon-images, avatars)   │
└──────────────────────────────────────────────────────────┘
```

---

## 📱 Funcionalidades Implementadas

| Feature | Estado |
|---------|--------|
| Auth (email + contraseña) | ✅ |
| Auth Google OAuth | ✅ |
| Registro como cliente / salón | ✅ |
| Búsqueda por ciudad | ✅ |
| Búsqueda geoespacial (GPS) | ✅ |
| Perfil detallado del salón | ✅ |
| Galería de fotos | ✅ |
| Flujo de reserva (3 pasos) | ✅ |
| Disponibilidad en tiempo real | ✅ |
| Mis reservas (próximas / pasadas) | ✅ |
| Cancelar reservas | ✅ |
| Valoraciones y reseñas | ✅ |
| Favoritos | ✅ |
| Dashboard salón con stats | ✅ |
| Agendar citas del día | ✅ |
| Completar / cancelar citas | ✅ |
| Suscripciones con Stripe | ✅ |
| Plan Básico (30€/mes) | ✅ |
| Plan Premium (40€/mes) | ✅ |
| Premium aparece primero | ✅ |
| Emails automáticos (Resend) | ✅ |
| Notificaciones in-app | ✅ |
| Upload de imágenes (Supabase Storage) | ✅ |
| RLS (Row Level Security) | ✅ |
| PWA (instalar en móvil) | ✅ |
| Responsive (mobile-first) | ✅ |

---

## 🔒 Seguridad

- **JWT verificado por Supabase** en cada request al backend
- **RLS activo** en todas las tablas: cada usuario solo ve sus datos
- **Service Role Key** solo en el backend, nunca en el cliente
- **Anon Key** en el frontend: solo puede hacer lo que RLS permite
- **Stripe Webhook signature** verificado en cada evento

---

## 💰 Costes Estimados

| Servicio | Gratis hasta... | Precio |
|---------|-----------------|--------|
| **Supabase** | 50k MAU, 500 MB BD | Free / $25/mes Pro |
| **Railway** | $5 crédito/mes | ~$20/mes |
| **Vercel** | Proyectos ilimitados | Free |
| **Stripe** | Sin mínimo | 1.4% + 0.25€ (UE) |
| **Resend** | 3,000 emails/mes | Free / $20/mes |

**Total para empezar: ~$0-20/mes**  
**Con 100 salones activos: ~$45/mes + comisiones Stripe**

---

## ✅ Checklist Pre-lanzamiento

- [ ] Ejecutar `supabase-migration.sql` completo
- [ ] Configurar todos los `.env`
- [ ] Activar Google OAuth en Supabase
- [ ] Crear productos en Stripe (Basic 30€ + Premium 40€)
- [ ] Configurar webhook de Stripe → `/api/webhooks/stripe`
- [ ] Verificar dominio en Resend
- [ ] Probar flujo completo: registro → buscar → reservar → confirmar
- [ ] Añadir Términos y Política de Privacidad (RGPD)
- [ ] Deploy backend → Railway
- [ ] Deploy frontend → Vercel
- [ ] Dominio personalizado (nailbook.es)

---

**¡Listo para lanzar! 🚀**
