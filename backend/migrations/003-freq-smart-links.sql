-- Additive FREQ Phase 1. Reuses the existing private_music_admins allowlist.
create table if not exists public.freq_releases (
 id uuid primary key default gen_random_uuid(), slug text not null unique,
 title text not null, artist text not null, description text not null default '',
 release_date date, artwork text not null default '', links jsonb not null default '{}',
 published boolean not null default false, updated_at timestamptz not null default now()
);
create table if not exists public.freq_events (
 id bigint generated always as identity primary key,
 release_id uuid not null references public.freq_releases(id), session_id uuid not null,
 kind text not null check(kind in ('visit','click')), service text not null default '',
 source text not null default 'direct', medium text not null default '', campaign text not null default '',
 created_at timestamptz not null default now(), unique(release_id,session_id,kind,service)
);
create index if not exists freq_events_release_date on public.freq_events(release_id,created_at);
alter table public.freq_releases enable row level security;
alter table public.freq_events enable row level security;
revoke all on public.freq_releases,public.freq_events from anon,authenticated;
create or replace function public.freq_is_admin() returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from public.private_music_admins where user_id=auth.uid());
$$;
create or replace function public.freq_save_release(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.freq_releases; k text; v text; host text;
begin
 if not public.freq_is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 if coalesce(p->>'slug','') !~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$' or length(trim(coalesce(p->>'title','')))=0 or length(p->>'title')>120 or length(trim(coalesce(p->>'artist','')))=0 or length(p->>'artist')>120 or length(coalesce(p->>'description',''))>1500 then raise exception 'Invalid release details'; end if;
 if jsonb_typeof(p->'links') is distinct from 'object' then raise exception 'Invalid service links'; end if;
 if octet_length(coalesce(p->>'artwork',''))>600000 or (coalesce(p->>'artwork','')<>'' and p->>'artwork' !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'Invalid artwork'; end if;
 for k,v in select * from jsonb_each_text(p->'links') loop
  host:=lower(substring(v from '^https://([^/:?#]+)'));
  if length(v)>2000 or host is null or not (
   (k='spotify' and host='open.spotify.com') or (k='apple' and host='music.apple.com') or
   (k='beatport' and host in ('beatport.com','www.beatport.com')) or
   (k='youtube' and host in ('youtube.com','www.youtube.com','music.youtube.com','youtu.be')) or
   (k='soundcloud' and host in ('soundcloud.com','www.soundcloud.com')) or
   (k='bandcamp' and (host='bandcamp.com' or host ~ '^[a-z0-9-]+\.bandcamp\.com$')) or
   (k='tidal' and host in ('tidal.com','www.tidal.com','listen.tidal.com'))
  ) then raise exception 'Invalid destination for %',k; end if;
 end loop;
 if coalesce((p->>'published')::boolean,false) and p->'links'='{}'::jsonb then raise exception 'Add at least one music service before publishing'; end if;
 insert into public.freq_releases(slug,title,artist,description,release_date,artwork,links,published)
 values(p->>'slug',trim(p->>'title'),trim(p->>'artist'),coalesce(p->>'description',''),nullif(p->>'release_date','')::date,coalesce(p->>'artwork',''),p->'links',coalesce((p->>'published')::boolean,false))
 on conflict(slug) do update set title=excluded.title,artist=excluded.artist,description=excluded.description,release_date=excluded.release_date,artwork=excluded.artwork,links=excluded.links,published=excluded.published,updated_at=now()
 returning * into r;
 return to_jsonb(r);
end $$;
create or replace function public.freq_list_releases() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.freq_is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by updated_at desc) from public.freq_releases r),'[]');
end $$;
create or replace function public.freq_public_release(p_slug text) returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('slug',slug,'title',title,'artist',artist,'description',description,'release_date',release_date,'artwork',artwork,'links',links)
 from public.freq_releases where slug=p_slug and published=true;
$$;
create or replace function public.freq_track(p_slug text,p_session uuid,p_kind text,p_service text default '',p_source text default 'direct',p_medium text default '',p_campaign text default '') returns boolean language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if p_session is null or p_kind not in ('visit','click') or p_kind is null or length(coalesce(p_service,''))>30 or length(coalesce(p_source,''))>100 or length(coalesce(p_medium,''))>100 or length(coalesce(p_campaign,''))>100 then return false; end if;
 select id into rid from public.freq_releases where slug=p_slug and published=true and (p_kind='visit' or links ? p_service);
 if rid is null then return false; end if;
 if p_kind='click' and not exists(select 1 from public.freq_events where release_id=rid and session_id=p_session and kind='visit') then return false; end if;
 if p_kind='click' then select source,medium,campaign into p_source,p_medium,p_campaign from public.freq_events where release_id=rid and session_id=p_session and kind='visit'; end if;
 insert into public.freq_events(release_id,session_id,kind,service,source,medium,campaign)
 values(rid,p_session,p_kind,case when p_kind='visit' then '' else p_service end,coalesce(nullif(p_source,''),'direct'),coalesce(p_medium,''),coalesce(p_campaign,'')) on conflict do nothing;
 return true;
end $$;
create or replace function public.freq_analytics(p_slug text,p_days integer default 30) returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid; cutoff timestamptz;
begin
 if not public.freq_is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 select id into rid from public.freq_releases where slug=p_slug;
 cutoff:=now()-make_interval(days=>least(365,greatest(1,coalesce(p_days,30))));
 return jsonb_build_object(
 'visits',(select count(*) from public.freq_events where release_id=rid and kind='visit' and created_at>=cutoff),
 'clicks',(select count(*) from public.freq_events where release_id=rid and kind='click' and created_at>=cutoff),
 'converted_visits',(select count(*) from public.freq_events v where v.release_id=rid and v.kind='visit' and v.created_at>=cutoff and exists(select 1 from public.freq_events c where c.release_id=rid and c.session_id=v.session_id and c.kind='click' and c.created_at>=cutoff)),
 'daily',coalesce((select jsonb_agg(x order by x.day) from (select to_char(created_at at time zone 'UTC','YYYY-MM-DD') as "day",count(*) filter(where kind='visit') visits,count(*) filter(where kind='click') clicks from public.freq_events where release_id=rid and created_at>=cutoff group by 1)x),'[]'::jsonb),
 'sources',coalesce((select jsonb_agg(x order by x.visits desc) from (select source,medium,campaign,count(*) filter(where kind='visit') visits,count(*) filter(where kind='click') clicks from public.freq_events where release_id=rid and created_at>=cutoff group by 1,2,3)x),'[]'::jsonb),
 'services',coalesce((select jsonb_agg(x order by x.clicks desc) from (select service,count(*) clicks from public.freq_events where release_id=rid and kind='click' and created_at>=cutoff group by 1)x),'[]'::jsonb));
end $$;
revoke all on function public.freq_is_admin(),public.freq_save_release(jsonb),public.freq_list_releases(),public.freq_public_release(text),public.freq_track(text,uuid,text,text,text,text,text),public.freq_analytics(text,integer) from public,anon,authenticated;
grant execute on function public.freq_is_admin(),public.freq_save_release(jsonb),public.freq_list_releases(),public.freq_analytics(text,integer) to authenticated;
grant execute on function public.freq_public_release(text),public.freq_track(text,uuid,text,text,text,text,text) to anon,authenticated;
