-- Run once in the Supabase SQL Editor to enable safe, concurrent vote toggles.
-- The function only returns the count and whether the caller voted. Voter keys stay private.
create or replace function public.toggle_complaint_vote(p_id text, p_voter_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_doc jsonb;
  current_voters jsonb;
  was_voted boolean;
begin
  if p_voter_key is null or length(p_voter_key) = 0 then
    raise exception 'A voter key is required';
  end if;

  select doc into current_doc
  from public.complaints
  where id = upper(trim(p_id))
  for update;

  if not found then
    return null;
  end if;

  current_voters := current_doc->'voters';
  if jsonb_typeof(current_voters) is distinct from 'array' then
    current_voters := '[]'::jsonb;
  end if;

  was_voted := current_voters ? p_voter_key;
  if was_voted then
    select coalesce(jsonb_agg(value), '[]'::jsonb)
      into current_voters
      from jsonb_array_elements(current_voters) as voters(value)
      where value #>> '{}' <> p_voter_key;
  else
    current_voters := current_voters || jsonb_build_array(p_voter_key);
  end if;

  update public.complaints
  set doc = jsonb_set(current_doc, '{voters}', current_voters, true),
      updated_at = now()
  where id = upper(trim(p_id));

  return jsonb_build_object(
    'votes', jsonb_array_length(current_voters),
    'voted', not was_voted
  );
end;
$$;

revoke all on function public.toggle_complaint_vote(text, text) from public;
grant execute on function public.toggle_complaint_vote(text, text) to service_role;
