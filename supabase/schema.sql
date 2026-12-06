-- GrowthSide — Production PostgreSQL Schema for Supabase (0$ Free Tier)
-- Security: Strict RLS enabled on EVERY table.
-- anon role has ZERO access. Only allowlisted admin JWTs (or server service_role) can access.

create table if not exists public.admin_allowlist (
  email text primary key,
  created_at timestamptz not null default now()
);

-- Replace with your own admin email in Supabase SQL Editor after running this schema:
-- insert into public.admin_allowlist (email) values ('you@example.com') on conflict do nothing;

create or replace function public.is_growthside_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.admin_allowlist a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create table if not exists public.playbook_state (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.videos (
  id text primary key,
  slot_key text unique not null,
  status text not null check (status in ('queued', 'approved', 'published', 'failed', 'rejected')),
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok')),
  external_video_id text,
  privacy_status text check (privacy_status in ('private', 'unlisted', 'public')),
  plan jsonb not null,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_videos_created_at on public.videos (created_at desc);
create index if not exists idx_videos_status on public.videos (status);

create table if not exists public.metrics_snapshots (
  id text primary key,
  video_id text not null references public.videos(id) on delete cascade,
  external_video_id text not null,
  platform text not null,
  hours_since_publish numeric not null,
  views integer not null default 0,
  likes integer not null default 0,
  comments_count integer not null default 0,
  average_view_duration_sec numeric,
  average_view_percentage numeric,
  subscribers_gained integer,
  captured_at timestamptz not null default now()
);

create index if not exists idx_metrics_video_id on public.metrics_snapshots (video_id, captured_at desc);

create table if not exists public.video_comments (
  id text primary key,
  video_id text not null references public.videos(id) on delete cascade,
  external_comment_id text unique not null,
  author text not null,
  text text not null,
  like_count integer not null default 0,
  published_at timestamptz not null,
  captured_at timestamptz not null default now()
);

create index if not exists idx_comments_video_id on public.video_comments (video_id, published_at desc);

create table if not exists public.attribution_events (
  id text primary key,
  video_id text not null,
  source_tag text not null,
  event_type text not null check (event_type in ('landing_visit', 'odak_open', 'store_click', 'signup')),
  created_at timestamptz not null default now()
);

create index if not exists idx_attribution_source on public.attribution_events (source_tag, created_at desc);

create table if not exists public.trends (
  id text primary key,
  raw_trend text not null,
  category text not null check (category in ('turkey_general', 'yks_student')),
  bridge_angle text not null,
  sample_hook text not null,
  suggested_format text not null,
  critic_approved boolean not null default false,
  critic_note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  discovered_at timestamptz not null default now()
);

create index if not exists idx_trends_discovered on public.trends (discovered_at desc);

create table if not exists public.api_telemetry (
  id text primary key,
  service text not null check (service in ('gemini', 'youtube_data', 'youtube_analytics', 'google_trends')),
  operation text not null,
  model text,
  prompt_tokens integer,
  output_tokens integer,
  quota_units integer,
  latency_ms integer not null,
  ok boolean not null,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_telemetry_created on public.api_telemetry (created_at desc);
create index if not exists idx_telemetry_service_day on public.api_telemetry (service, created_at desc);

create table if not exists public.run_logs (
  id text primary key,
  workflow text not null check (workflow in ('publish', 'analyze', 'trends', 'manual')),
  status text not null check (status in ('success', 'skipped', 'failed')),
  summary text not null,
  details jsonb,
  duration_ms integer not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_runs_created on public.run_logs (created_at desc);

create table if not exists public.chat_messages (
  id text primary key,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- Enable strict Row Level Security on every table
alter table public.admin_allowlist enable row level security;
alter table public.playbook_state enable row level security;
alter table public.videos enable row level security;
alter table public.metrics_snapshots enable row level security;
alter table public.video_comments enable row level security;
alter table public.attribution_events enable row level security;
alter table public.trends enable row level security;
alter table public.api_telemetry enable row level security;
alter table public.run_logs enable row level security;
alter table public.chat_messages enable row level security;

-- Explicit table grants for server-side service_role (required on modern Supabase projects)
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;

-- Admin-only policies (service_role bypasses RLS automatically in Supabase)
create policy "admin_all_playbook" on public.playbook_state for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_videos" on public.videos for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_metrics" on public.metrics_snapshots for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_comments" on public.video_comments for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_attribution" on public.attribution_events for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_trends" on public.trends for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_telemetry" on public.api_telemetry for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_runs" on public.run_logs for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
create policy "admin_all_chat" on public.chat_messages for all using (public.is_growthside_admin()) with check (public.is_growthside_admin());
