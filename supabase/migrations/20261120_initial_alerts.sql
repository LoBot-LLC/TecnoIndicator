CREATE TABLE IF NOT EXISTS alert_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,  -- nullable for anonymous sessions; can reference auth.users later
  commodity TEXT NOT NULL CHECK (commodity IN ('oil','electricity','water')),
  region TEXT NOT NULL DEFAULT 'global' CHECK (region IN ('global','africa','asia','europe','latinamerica')),
  lower_threshold NUMERIC,          -- "drops below $Y"
  upper_threshold NUMERIC,          -- "price exceeds $X"
  horizon_year INTEGER NOT NULL CHECK (horizon_year BETWEEN 1 AND 10),
  direction TEXT NOT NULL CHECK (direction IN ('above','below')),  -- which threshold type
  created_at TIMESTAMPTZ DEFAULT now(),
  dismissed BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS alert_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID REFERENCES alert_rules(id) ON DELETE CASCADE,
  commodity TEXT NOT NULL,
  region TEXT NOT NULL,
  horizon_year INTEGER NOT NULL,
  triggered_at TIMESTAMPTZ DEFAULT now(),
  band_value NUMERIC,  -- the forecast band value that crossed the threshold
  threshold_value NUMERIC,
  direction TEXT NOT NULL,
  email_sent BOOLEAN DEFAULT false,
  dismissed BOOLEAN DEFAULT false
);