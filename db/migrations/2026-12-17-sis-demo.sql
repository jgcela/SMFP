-- School data sources (lib/sis) and the demo school.
-- Additive only: new columns with defaults, a new table, partial unique indexes.
-- Safe to run more than once and safe for the live portal (St. Mary keeps sis_source = 'none').

-- Where a school's roster comes from: none | mock (demo only) | oneroster | facts.
alter table schools add column if not exists sis_source text not null default 'none';
alter table schools drop constraint if exists schools_sis_source_check;
alter table schools add constraint schools_sis_source_check check (sis_source in ('none', 'mock', 'oneroster', 'facts'));
-- Settings of the source (not secret): mock {seed, families, round}; oneroster {baseUrl, schoolId, tokenUrl}.
alter table schools add column if not exists sis_config jsonb not null default '{}'::jsonb;
-- A demo school holds only made-up people. Only a demo school may use the "mock" source.
alter table schools add column if not exists is_demo boolean not null default false;
alter table schools drop constraint if exists schools_mock_only_demo;
alter table schools add constraint schools_mock_only_demo check (sis_source <> 'mock' or is_demo);

-- The source's id of a family (household) and of a student, for rows the sync created.
alter table families add column if not exists sis_id text;
create unique index if not exists families_sis on families(school_id, sis_id) where sis_id is not null;
alter table children add column if not exists sis_id text;
create unique index if not exists children_sis on children(school_id, sis_id) where sis_id is not null;

-- One row per sync: counts only (or the error), never names.
create table if not exists sis_syncs (
  id          bigserial primary key,
  school_id   integer not null references schools(id) on delete cascade,
  source      text not null,
  summary     jsonb not null default '{}'::jsonb,
  error       text not null default '',
  created_at  timestamptz not null default now(),
  created_by  text not null default ''
);
create index if not exists sis_syncs_school on sis_syncs(school_id, created_at desc);
