-- ============================================================
-- NailBook - Supabase Migration
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- ─────────────────────────────────────
-- ENUMS
-- ─────────────────────────────────────
CREATE TYPE user_role AS ENUM ('CLIENT', 'SALON_OWNER', 'ADMIN');
CREATE TYPE subscription_plan AS ENUM ('BASIC', 'PREMIUM');
CREATE TYPE subscription_status AS ENUM ('ACTIVE', 'CANCELED', 'EXPIRED', 'TRIAL', 'PAST_DUE');
CREATE TYPE booking_status AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELED', 'NO_SHOW');
CREATE TYPE notification_type AS ENUM (
  'BOOKING_CONFIRMED', 'BOOKING_REMINDER', 'BOOKING_CANCELED',
  'REVIEW_REQUEST', 'SUBSCRIPTION_EXPIRING'
);

-- ─────────────────────────────────────
-- EXTENSIONS
-- ─────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis"; -- Para búsqueda geoespacial

-- ─────────────────────────────────────
-- PROFILES (extiende auth.users)
-- ─────────────────────────────────────
CREATE TABLE profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  phone       TEXT,
  avatar_url  TEXT,
  role        user_role NOT NULL DEFAULT 'CLIENT',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'CLIENT')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─────────────────────────────────────
-- SALONS
-- ─────────────────────────────────────
CREATE TABLE salons (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                    TEXT NOT NULL,
  slug                    TEXT NOT NULL UNIQUE,
  description             TEXT,
  phone                   TEXT NOT NULL,
  email                   TEXT NOT NULL,
  address                 TEXT NOT NULL,
  city                    TEXT NOT NULL,
  postal_code             TEXT NOT NULL,
  latitude                DOUBLE PRECISION NOT NULL,
  longitude               DOUBLE PRECISION NOT NULL,
  location                GEOGRAPHY(POINT, 4326),  -- PostGIS para búsqueda geoespacial
  cover_image             TEXT,
  gallery_images          TEXT[] DEFAULT '{}',
  working_hours           JSONB NOT NULL DEFAULT '{}',
  is_active               BOOLEAN NOT NULL DEFAULT TRUE,
  average_rating          DECIMAL(3,2) NOT NULL DEFAULT 0,
  total_reviews           INTEGER NOT NULL DEFAULT 0,
  total_bookings          INTEGER NOT NULL DEFAULT 0,
  subscription_plan       subscription_plan NOT NULL DEFAULT 'BASIC',
  subscription_status     subscription_status NOT NULL DEFAULT 'TRIAL',
  subscription_started_at TIMESTAMPTZ,
  subscription_ends_at    TIMESTAMPTZ,
  stripe_customer_id      TEXT UNIQUE,
  stripe_subscription_id  TEXT UNIQUE,
  owner_id                UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update location from lat/lng
CREATE OR REPLACE FUNCTION update_salon_location()
RETURNS TRIGGER AS $$
BEGIN
  NEW.location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_salon_location
  BEFORE INSERT OR UPDATE OF latitude, longitude ON salons
  FOR EACH ROW EXECUTE FUNCTION update_salon_location();

CREATE INDEX idx_salons_city ON salons(city);
CREATE INDEX idx_salons_location ON salons USING GIST(location);
CREATE INDEX idx_salons_subscription ON salons(subscription_plan, subscription_status);
CREATE INDEX idx_salons_rating ON salons(average_rating DESC);
CREATE INDEX idx_salons_active ON salons(is_active, subscription_status);

-- ─────────────────────────────────────
-- SERVICES
-- ─────────────────────────────────────
CREATE TABLE services (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  salon_id    UUID NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  duration    INTEGER NOT NULL,  -- minutos
  price       DECIMAL(10,2) NOT NULL,
  image       TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_services_salon ON services(salon_id, is_active);

-- ─────────────────────────────────────
-- BOOKINGS
-- ─────────────────────────────────────
CREATE TABLE bookings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_number  TEXT NOT NULL UNIQUE,
  client_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  salon_id        UUID NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
  service_id      UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  date            TIMESTAMPTZ NOT NULL,
  status          booking_status NOT NULL DEFAULT 'CONFIRMED',
  notes           TEXT,
  total_price     DECIMAL(10,2) NOT NULL,
  reminder_sent   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bookings_salon_date ON bookings(salon_id, date);
CREATE INDEX idx_bookings_client ON bookings(client_id, date DESC);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_date ON bookings(date);

-- ─────────────────────────────────────
-- REVIEWS
-- ─────────────────────────────────────
CREATE TABLE reviews (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  salon_id    UUID NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  response    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(client_id, salon_id)
);

CREATE INDEX idx_reviews_salon ON reviews(salon_id);

-- Auto-update salon rating
CREATE OR REPLACE FUNCTION update_salon_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE salons
  SET
    average_rating = (
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM reviews
      WHERE salon_id = COALESCE(NEW.salon_id, OLD.salon_id)
    ),
    total_reviews = (
      SELECT COUNT(*) FROM reviews
      WHERE salon_id = COALESCE(NEW.salon_id, OLD.salon_id)
    )
  WHERE id = COALESCE(NEW.salon_id, OLD.salon_id);
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER sync_salon_rating
  AFTER INSERT OR UPDATE OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION update_salon_rating();

-- ─────────────────────────────────────
-- CLOSED DATES
-- ─────────────────────────────────────
CREATE TABLE closed_dates (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  salon_id    UUID NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  reason      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_closed_dates_salon ON closed_dates(salon_id, date);

-- ─────────────────────────────────────
-- FAVORITES
-- ─────────────────────────────────────
CREATE TABLE favorites (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  salon_id    UUID NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, salon_id)
);

CREATE INDEX idx_favorites_user ON favorites(user_id);

-- ─────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type        notification_type NOT NULL,
  title       TEXT NOT NULL,
  message     TEXT NOT NULL,
  data        JSONB,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- ─────────────────────────────────────
-- UPDATED_AT TRIGGERS
-- ─────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER salons_updated_at   BEFORE UPDATE ON salons   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER services_updated_at BEFORE UPDATE ON services FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER bookings_updated_at BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER reviews_updated_at  BEFORE UPDATE ON reviews  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────────────────
-- RPC: SEARCH SALONS NEAR LOCATION
-- ─────────────────────────────────────
CREATE OR REPLACE FUNCTION search_salons_near(
  p_lat        DOUBLE PRECISION,
  p_lng        DOUBLE PRECISION,
  p_radius_km  DOUBLE PRECISION DEFAULT 10,
  p_city       TEXT DEFAULT NULL,
  p_min_rating DOUBLE PRECISION DEFAULT 0
)
RETURNS TABLE (
  id                   UUID,
  name                 TEXT,
  slug                 TEXT,
  description          TEXT,
  phone                TEXT,
  email                TEXT,
  address              TEXT,
  city                 TEXT,
  postal_code          TEXT,
  latitude             DOUBLE PRECISION,
  longitude            DOUBLE PRECISION,
  cover_image          TEXT,
  gallery_images       TEXT[],
  working_hours        JSONB,
  average_rating       DECIMAL,
  total_reviews        INTEGER,
  total_bookings       INTEGER,
  subscription_plan    subscription_plan,
  subscription_status  subscription_status,
  owner_id             UUID,
  created_at           TIMESTAMPTZ,
  distance_km          DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id, s.name, s.slug, s.description, s.phone, s.email,
    s.address, s.city, s.postal_code, s.latitude, s.longitude,
    s.cover_image, s.gallery_images, s.working_hours,
    s.average_rating, s.total_reviews, s.total_bookings,
    s.subscription_plan, s.subscription_status, s.owner_id,
    s.created_at,
    ST_Distance(s.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography) / 1000 AS distance_km
  FROM salons s
  WHERE
    s.is_active = TRUE
    AND s.subscription_status = 'ACTIVE'
    AND s.average_rating >= p_min_rating
    AND (p_city IS NULL OR s.city ILIKE '%' || p_city || '%')
    AND ST_DWithin(
      s.location,
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
      p_radius_km * 1000
    )
  ORDER BY
    -- Premium aparece primero
    CASE s.subscription_plan WHEN 'PREMIUM' THEN 0 ELSE 1 END ASC,
    -- Luego por distancia
    ST_Distance(s.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography) ASC;
END;
$$ LANGUAGE plpgsql;

-- ─────────────────────────────────────
-- RPC: GET SALON AVAILABILITY
-- ─────────────────────────────────────
CREATE OR REPLACE FUNCTION get_salon_availability(
  p_salon_id  UUID,
  p_date      DATE,
  p_duration  INTEGER  -- duración del servicio en minutos
)
RETURNS TABLE (slot_time TEXT) AS $$
DECLARE
  v_working_hours JSONB;
  v_day_name      TEXT;
  v_open_time     TIME;
  v_close_time    TIME;
  v_slot          TIME;
  v_is_closed     BOOLEAN;
BEGIN
  -- Verificar si el día está cerrado
  SELECT EXISTS(
    SELECT 1 FROM closed_dates
    WHERE salon_id = p_salon_id AND date = p_date
  ) INTO v_is_closed;

  IF v_is_closed THEN RETURN; END IF;

  -- Obtener horario del día
  SELECT working_hours INTO v_working_hours FROM salons WHERE id = p_salon_id;
  v_day_name := LOWER(TO_CHAR(p_date, 'dy'));  -- lun, mar, mié...

  IF v_working_hours->v_day_name IS NULL OR (v_working_hours->v_day_name->>'closed')::boolean THEN
    RETURN;
  END IF;

  v_open_time  := (v_working_hours->v_day_name->>'open')::TIME;
  v_close_time := (v_working_hours->v_day_name->>'close')::TIME;

  -- Generar slots de 30 minutos
  v_slot := v_open_time;
  WHILE v_slot + (p_duration || ' minutes')::INTERVAL <= v_close_time LOOP
    -- Verificar si el slot no está ocupado
    IF NOT EXISTS (
      SELECT 1 FROM bookings
      WHERE
        salon_id = p_salon_id
        AND status NOT IN ('CANCELED', 'NO_SHOW')
        AND date::DATE = p_date
        AND date::TIME = v_slot
    ) THEN
      slot_time := TO_CHAR(v_slot, 'HH24:MI');
      RETURN NEXT;
    END IF;
    v_slot := v_slot + INTERVAL '30 minutes';
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- ─────────────────────────────────────
-- ROW LEVEL SECURITY (RLS)
-- ─────────────────────────────────────
ALTER TABLE profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE salons        ENABLE ROW LEVEL SECURITY;
ALTER TABLE services      ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews       ENABLE ROW LEVEL SECURITY;
ALTER TABLE closed_dates  ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites     ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users see own profile"     ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile"  ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Service role full access"  ON profiles FOR ALL USING (auth.role() = 'service_role');

-- SALONS (lectura pública, escritura sólo owner)
CREATE POLICY "Public can view active salons"   ON salons FOR SELECT USING (is_active = TRUE OR owner_id = auth.uid());
CREATE POLICY "Owner manages own salon"         ON salons FOR ALL USING (owner_id = auth.uid());
CREATE POLICY "Service role full access"        ON salons FOR ALL USING (auth.role() = 'service_role');

-- SERVICES (lectura pública)
CREATE POLICY "Public can view active services" ON services FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Owner manages services"          ON services FOR ALL
  USING (EXISTS (SELECT 1 FROM salons WHERE id = services.salon_id AND owner_id = auth.uid()));
CREATE POLICY "Service role full access"        ON services FOR ALL USING (auth.role() = 'service_role');

-- BOOKINGS
CREATE POLICY "Clients see own bookings"        ON bookings FOR SELECT USING (client_id = auth.uid());
CREATE POLICY "Salon owner sees salon bookings" ON bookings FOR SELECT
  USING (EXISTS (SELECT 1 FROM salons WHERE id = bookings.salon_id AND owner_id = auth.uid()));
CREATE POLICY "Clients create bookings"         ON bookings FOR INSERT WITH CHECK (client_id = auth.uid());
CREATE POLICY "Clients cancel own bookings"     ON bookings FOR UPDATE USING (client_id = auth.uid());
CREATE POLICY "Owner updates booking status"    ON bookings FOR UPDATE
  USING (EXISTS (SELECT 1 FROM salons WHERE id = bookings.salon_id AND owner_id = auth.uid()));
CREATE POLICY "Service role full access"        ON bookings FOR ALL USING (auth.role() = 'service_role');

-- REVIEWS
CREATE POLICY "Public can view reviews"         ON reviews FOR SELECT USING (TRUE);
CREATE POLICY "Clients create reviews"          ON reviews FOR INSERT WITH CHECK (client_id = auth.uid());
CREATE POLICY "Clients update own reviews"      ON reviews FOR UPDATE USING (client_id = auth.uid());
CREATE POLICY "Service role full access"        ON reviews FOR ALL USING (auth.role() = 'service_role');

-- CLOSED DATES
CREATE POLICY "Public can view closed dates"    ON closed_dates FOR SELECT USING (TRUE);
CREATE POLICY "Owner manages closed dates"      ON closed_dates FOR ALL
  USING (EXISTS (SELECT 1 FROM salons WHERE id = closed_dates.salon_id AND owner_id = auth.uid()));

-- FAVORITES
CREATE POLICY "Users manage own favorites"      ON favorites FOR ALL USING (user_id = auth.uid());

-- NOTIFICATIONS
CREATE POLICY "Users see own notifications"     ON notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users mark own as read"          ON notifications FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "Service role full access"        ON notifications FOR ALL USING (auth.role() = 'service_role');

-- ─────────────────────────────────────
-- STORAGE BUCKETS
-- ─────────────────────────────────────
INSERT INTO storage.buckets (id, name, public) VALUES ('salon-images', 'salon-images', TRUE);
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', TRUE);

CREATE POLICY "Anyone can view salon images"    ON storage.objects FOR SELECT USING (bucket_id = 'salon-images');
CREATE POLICY "Owner can upload salon images"   ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'salon-images' AND auth.role() = 'authenticated');
CREATE POLICY "Anyone can view avatars"         ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users upload own avatar"         ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
