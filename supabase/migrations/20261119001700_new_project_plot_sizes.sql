-- Plot sizes are stored in sq ft. Prices are derived from the current rate.
create function private.validate_project_plot_sizes(pricing jsonb) returns void
language plpgsql set search_path='' as $$
declare
 sizes jsonb := pricing->'plotSizes';
 size jsonb;
 rate numeric;
 total numeric;
begin
 if sizes is null then return; end if;
 if jsonb_typeof(sizes) <> 'array' then
  raise exception 'Invalid plot sizes' using errcode='22023';
 end if;
 if jsonb_array_length(sizes)=0 then return; end if;
 rate := (pricing->>'pricePerSqft')::numeric;
 if rate is null then raise exception 'Plot sizes require a price per sq ft' using errcode='22023'; end if;
 for size in select value from jsonb_array_elements(sizes) loop
  if size='null'::jsonb then raise exception 'Invalid plot sizes' using errcode='22023'; end if;
  perform private.validate_property_object(jsonb_build_object('plotSizes',size),'{"plotSizes":"decimal"}','projectPricing');
  total := round((size#>>'{}')::numeric * rate, 2);
  if total <= 0 or total > 999999999999 then raise exception 'Invalid calculated plot price' using errcode='22023'; end if;
 end loop;
end;
$$;
revoke all on function private.validate_project_plot_sizes(jsonb) from public, anon, authenticated;

do $migration$
declare
 validator text := pg_get_functiondef('private.validate_property_payload(jsonb)'::regprocedure);
 rule_line constant text := '  perform private.validate_property_object(coalesce(p->k,''{}''),rules->k,k);';
 plot_rules constant text := $rules$  if subtype='NEW_PROJECT_PLOT' and k='projectPricing' and jsonb_typeof(p->k)='object' then
   perform private.validate_property_object((p->k)-'plotSizes',rules->k,k);
   perform private.validate_project_plot_sizes(p->k);
  else
    perform private.validate_property_object(coalesce(p->k,'{}'),rules->k,k);
  end if;$rules$;
begin
 if array_length(string_to_array(validator, rule_line), 1) is distinct from 2 then
  raise exception 'Could not locate the property details validation rule';
 end if;
 execute replace(validator, rule_line, plot_rules);
end;
$migration$;
