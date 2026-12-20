-- Keep the existing property checks and extend the rental details rules for flats and villas/duplexes.
do $migration$
declare
 validator text := pg_get_functiondef('private.validate_property_payload(jsonb)'::regprocedure);
 rules_loop constant text := ' for k in select jsonb_object_keys(rules) loop';
 rental_rules constant text := $rules$ if subtype in ('RENTAL_FLAT', 'RENTAL_VILLA') then
  rules := jsonb_set(rules, '{rentalInfo}',
    (rules->'rentalInfo') || '{"carpetArea":"decimal","balcony":"integer"}'::jsonb);
 end if;
$rules$;
begin
 if array_length(string_to_array(validator, rules_loop), 1) is distinct from 2 then
  raise exception 'Could not locate the property details validation loop';
 end if;
 execute replace(validator, rules_loop, rental_rules || rules_loop);
end;
$migration$;
