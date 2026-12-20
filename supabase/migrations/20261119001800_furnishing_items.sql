-- Keep retired IDs valid so existing listings can still be edited.
do $migration$
declare
 validator text := pg_get_functiondef('private.validate_property_payload(jsonb)'::regprocedure);
 previous_items constant text := $items$when 'furnishingItems' then array['ac','modular_kitchen','wardrobe','sofa','bed','tv_unit','geyser','false_ceiling','premium_lighting','dining_area']$items$;
 updated_items constant text := $items$when 'furnishingItems' then array['ac','modular_kitchen','wardrobe','sofa','bed','tv_unit','geyser','false_ceiling','premium_lighting','dining_area',
    'mattress','dining_table_and_chairs','study_desk_and_chair','refrigerator','washing_machine','television','microwave','water_purifier','kitchen_chimney','cooktop','ceiling_fans','curtains_and_blinds']$items$;
begin
 if array_length(string_to_array(validator, previous_items), 1) is distinct from 2 then
  raise exception 'Could not locate the furnishing items allowlist';
 end if;
 execute replace(validator, previous_items, updated_items);
end;
$migration$;
