\set ON_ERROR_STOP on
begin;
\ir ../assertions.sql
insert into auth.users(id,email) values
 ('71000000-0000-4000-8000-000000000001','property-admin@example.test'),
 ('71000000-0000-4000-8000-000000000002','property-staff@example.test'),
 ('71000000-0000-4000-8000-000000000003','other-staff@example.test'),
 ('71000000-0000-4000-8000-000000000004','ordinary@example.test');
update private.user_access set role='admin' where user_id='71000000-0000-4000-8000-000000000001';
update private.user_access set role='subadmin' where user_id in ('71000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000003');
insert into private.user_permissions values('71000000-0000-4000-8000-000000000002','manage_properties'),('71000000-0000-4000-8000-000000000003','manage_users');
create function pg_temp.property_fixture(subtype text default 'RESALE_FLAT') returns jsonb language sql as $$
 select jsonb_build_object('title','Test property','description','A description','propertyType',s.property_type,'category',c.code,'subcategory',s.code,
 'price',case when s.code='RESALE_PLOT' then '3000308.50' else '1234567.89' end,
 'area','1200.1234','areaUnit',case when s.code='RESALE_PLOT' then 'sq_ft' else 'sq_yards' end,'bedrooms',0,'bathrooms',0,
 'resaleInfo',case when s.code='RESALE_PLOT' then '{"pricePerSqft":"2500"}'::jsonb else '{}'::jsonb end,
 'location',jsonb_build_object('address','Example street','city','Bhubaneswar','state','Odisha','latitude','0','longitude','0'),
 'contact',jsonb_build_object('phone','9776631999'),'featured',false,
 'newProjectInfo',case when s.code like 'NEW_PROJECT_%' then '{"plotLength":"10","plotWidth":"20","projectName":"Test project","builderName":"Test builder","projectStatus":"NEW_LAUNCH"}'::jsonb else '{}'::jsonb end,
 'projectPricing',case when s.code in ('NEW_PROJECT_APARTMENT','NEW_PROJECT_VILLA') then '{"unitConfigurations":{"bhk2":{"superBuildUpArea":"1200","carpetArea":"900","price":"8000000"}}}'::jsonb else '{}'::jsonb end)
 from public.property_subtypes s join public.categories c on c.id=s.category_id where s.code=subtype;
$$;
grant execute on function pg_temp.property_fixture(text) to public;
set local role anon;
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),'{}','[]')$s$,'42501','anonymous writes denied');
reset role;
select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000004"}',true);
set local role authenticated;
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),'{}','[]')$s$,'42501','ordinary writes denied');
select pg_temp.expect_error($s$update public.properties set title='Forged'$s$,'42501','direct table writes denied');
reset role;
select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),'{}','[]')$s$,'42501','unrelated capability denied');
reset role;
select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000002"}',true);
set local role authenticated;
do $$
declare s text; r jsonb; replay jsonb; payload jsonb; request_id uuid; session_id uuid; initial_count integer;
begin
 for s in select code from public.property_subtypes loop
  request_id:=gen_random_uuid(); session_id:=gen_random_uuid();
  payload:=pg_temp.property_fixture(s);
  if s in ('RENTAL_FLAT', 'RENTAL_VILLA') then
   payload:=payload||'{"rentalInfo":{"carpetArea":"900.1234","balcony":"0"}}';
  end if;
  r:=public.save_property(request_id,payload,'[]',null,null,session_id);
  replay:=public.save_property(request_id,payload,'[]',null,null,session_id);
  if s in ('RENTAL_FLAT', 'RENTAL_VILLA') then
   perform pg_temp.assert_true(r#>>'{property,rentalInfo,carpetArea}'='900.1234' and r#>>'{property,rentalInfo,balcony}'='0',s||' carpet area and zero balconies round trip');
  end if;
  perform pg_temp.assert_true(r=replay,'exact retry returns original DTO');
  perform pg_temp.assert_true((public.save_property(gen_random_uuid(),pg_temp.property_fixture(s)||'{"title":"Edited subtype"}','[]',(r#>>'{property,id}')::uuid,1)#>>'{property,version}')='2','every subtype update round trip');
  perform pg_temp.assert_true(r#>>'{property,propertyId}' ~ '^DEL-(NP|RS|REN|CB|CL)-[0-9]{3,}$','allocated ID');
  perform pg_temp.assert_true(r#>>'{property,location,latitude}'='0' and r#>>'{property,area}'='1200.1234','coordinates and decimals survive');
 end loop;
end $$;
select pg_temp.assert_true((select count(*)=19 from public.properties where posted_by='71000000-0000-4000-8000-000000000002'),'all 19 subtype saves');
select set_config('test.amenities','["gym","rooftop_cafe","sky_gym","infinity_swimming_pool","tennis_court","childrens_adventure_play_area","ev_charging_stations","pet_friendly_park"]',true);
select set_config('test.furnishing_items','["ac","premium_lighting","dining_area","mattress","dining_table_and_chairs","study_desk_and_chair","refrigerator","washing_machine","television","microwave","water_purifier","kitchen_chimney","cooktop","ceiling_fans","curtains_and_blinds"]',true);
select set_config('test.result',public.save_property('72000000-0000-4000-8000-000000000001',pg_temp.property_fixture()||'{"resaleInfo":{"floorNumber":0,"totalFloors":2,"readyToMove":false}}'||jsonb_build_object('amenities',current_setting('test.amenities')::jsonb,'furnishingItems',current_setting('test.furnishing_items')::jsonb),'[]',null,null,'73000000-0000-4000-8000-000000000001')::text,true);
select pg_temp.assert_true(current_setting('test.result')::jsonb#>'{property,amenities}'=current_setting('test.amenities')::jsonb,'legacy and premium amenities round trip');
select pg_temp.assert_true(current_setting('test.result')::jsonb#>'{property,furnishingItems}'=current_setting('test.furnishing_items')::jsonb,'new and legacy furnishing items round trip');
select set_config('test.id',current_setting('test.result')::jsonb#>>'{property,id}',true);
select pg_temp.expect_error($s$select public.save_property('72000000-0000-4000-8000-000000000001',pg_temp.property_fixture()||'{"title":"Changed"}','[]',null,null,'73000000-0000-4000-8000-000000000001')$s$,'40001','idempotency payload mismatch rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture(),'[]',null,null,'73000000-0000-4000-8000-000000000001')$s$,'40001','same create session cannot duplicate listing');
select set_config('test.updated',public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"title":"Updated title","status":"sold"}','[]',current_setting('test.id')::uuid,1)::text,true);
select pg_temp.assert_true(current_setting('test.updated')::jsonb#>>'{property,version}'='2','version increments');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture(),'[]',current_setting('test.id')::uuid,1)$s$,'40001','stale update rejected');
select pg_temp.expect_error($s$select public.delete_property(gen_random_uuid(),current_setting('test.id')::uuid,1)$s$,'40001','stale delete rejected');
-- Validation is exercised through the actual writer, not only private helpers.
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"admin":true}','[]',null,null,gen_random_uuid())$s$,'22023','unknown root key');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"resaleInfo":{"mystery":"value"}}','[]',null,null,gen_random_uuid())$s$,'22023','unknown nested key');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"price":"1.001"}','[]',null,null,gen_random_uuid())$s$,'22023','money scale');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"area":"NaN"}','[]',null,null,gen_random_uuid())$s$,'22023','NaN rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"bedrooms":1.5}','[]',null,null,gen_random_uuid())$s$,'22023','fractional room counts rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"resaleInfo":{"readyToMove":"false"}}','[]',null,null,gen_random_uuid())$s$,'22023','strict boolean');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"resaleInfo":{"availableFrom":"2026-02-30"}}','[]',null,null,gen_random_uuid())$s$,'22023','calendar date');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"facilities":["bank"]}','[]',null,null,gen_random_uuid())$s$,'22023','array allowlist');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"amenities":["gym","gym"]}','[]',null,null,gen_random_uuid())$s$,'22023','duplicate arrays');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"amenities":["unknown_amenity"]}','[]',null,null,gen_random_uuid())$s$,'22023','unknown amenity rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"category":"RENT"}','[]',null,null,gen_random_uuid())$s$,'22023','category mismatch');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('RENTAL_FLAT')||'{"rentalInfo":{"monthlyRent":"999"}}','[]',null,null,gen_random_uuid())$s$,'22023','conflicting duplicate rent');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('RENTAL_FLAT')||'{"rentalInfo":{"balcony":1.5}}','[]',null,null,gen_random_uuid())$s$,'22023','fractional balconies rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('RENTAL_INDIVIDUAL_FLOOR')||'{"rentalInfo":{"carpetArea":900}}','[]',null,null,gen_random_uuid())$s$,'22023','rental area and balcony fields are subtype specific');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"rentalInfo":{"securityDeposit":10}}','[]',null,null,gen_random_uuid())$s$,'22023','wrong subtype details');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('NEW_PROJECT_APARTMENT')||'{"projectPricing":{"unitConfigurations":{"bhk2":{"superBuildUpArea":"100","carpetArea":"110","price":"100"}}}}','[]',null,null,gen_random_uuid())$s$,'22023','invalid unit rolls back');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture(),'[{"imageId":"74000000-0000-4000-8000-000000000001"}]',null,null,gen_random_uuid())$s$,'42501','invalid image reference rolls back');
select pg_temp.assert_true((select count(*)=20 from public.properties where posted_by='71000000-0000-4000-8000-000000000002'),'failed writes left no partial properties');
reset role;
-- Synthetic validated metadata tests the real attachment transaction, not S3 decoding.
insert into private.uploads(id,actor_id,property_id,pending_key,final_key,state,declared_mime,declared_size,checksum,expires_at,validated_mime,validated_size,width,height)
 values('74000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000002',current_setting('test.id')::uuid,
 'pending/property-write-test','properties/74000000-0000-4000-8000-000000000002/74000000-0000-4000-8000-000000000003.jpg','validated','image/jpeg',100,repeat('a',64),now()+interval '1 hour','image/jpeg',100,20,20);
set local role authenticated;
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture()||'{"title":"Updated title","status":"sold"}','[{"uploadId":"74000000-0000-4000-8000-000000000002"},{"imageId":"74000000-0000-4000-8000-000000000001"}]',current_setting('test.id')::uuid,2)$s$,'42501','later image failure rolls back earlier attachment');
reset role;
select pg_temp.assert_true((select state='validated' from private.uploads where id='74000000-0000-4000-8000-000000000002') and not exists(select 1 from public.property_images where property_id=current_setting('test.id')::uuid) and (select version=2 from public.properties where id=current_setting('test.id')::uuid),'failed attachment retains reservation and property version');
set local role authenticated;
select public.save_property('72000000-0000-4000-8000-000000000003',pg_temp.property_fixture()||'{"title":"Updated title","status":"sold"}','[{"uploadId":"74000000-0000-4000-8000-000000000002"}]',current_setting('test.id')::uuid,2);
select public.save_property('72000000-0000-4000-8000-000000000003',pg_temp.property_fixture()||'{"title":"Updated title","status":"sold"}','[{"uploadId":"74000000-0000-4000-8000-000000000002"}]',current_setting('test.id')::uuid,2);
select pg_temp.assert_true((select count(*)=1 from public.property_images where property_id=current_setting('test.id')::uuid),'successful retry does not duplicate attached image');
reset role;
insert into public.inquiries(name,email,message,property_id) values('Test lead','lead@example.test','Question',current_setting('test.id')::uuid);
set local role authenticated;
select public.delete_property('72000000-0000-4000-8000-000000000002',current_setting('test.id')::uuid,3);
select public.delete_property('72000000-0000-4000-8000-000000000002',current_setting('test.id')::uuid,3);
reset role;
select pg_temp.assert_true(exists(select 1 from private.deletion_jobs where object_key='properties/74000000-0000-4000-8000-000000000002/74000000-0000-4000-8000-000000000003.jpg'),'property delete queues final image cleanup');
select pg_temp.assert_true((select property_id is null and property_title='Updated title' from public.inquiries where email='lead@example.test'),'delete preserves inquiry and snapshots');
update private.user_access set active=false where user_id='71000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture(),'[]',null,null,gen_random_uuid())$s$,'42501','inactive existing JWT denied');
reset role;
-- Check plot creation, edits and the public projection through the actual RPCs.
update private.user_access set active=true where user_id='71000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$
declare
 resale jsonb := pg_temp.property_fixture('RESALE_PLOT') || '{
  "area":"1200","price":"3000000.00",
  "resaleInfo":{"pricePerSqft":"2500","plotLength":"40","plotWidth":"30","frontageWidth":"28"},
  "commonInfo":{"facing":"NORTH","roadWidth":"26.5"},"facilities":["electrification","market"]}';
 project jsonb := pg_temp.property_fixture('NEW_PROJECT_PLOT') || '{
  "newProjectInfo":{"projectName":"Plot development"},"projectPricing":{"pricePerSqft":"3000","plotSizes":["1500","2000","3000"]},
  "commonInfo":{"roadWidth":"42"}}';
 resale_id uuid; project_id uuid; listed jsonb;
begin
 resale_id := (public.save_property(gen_random_uuid(),resale,'[]',null,null,gen_random_uuid())#>>'{property,id}')::uuid;
 project_id := (public.save_property(gen_random_uuid(),project,'[]',null,null,gen_random_uuid())#>>'{property,id}')::uuid;
 listed := public.get_property(resale_id)->'property';
 perform pg_temp.assert_true(listed->>'price'='3000000.00' and listed#>>'{resaleInfo,frontageWidth}'='28'
  and listed#>>'{propertyDetails,facing}'='NORTH' and listed#>>'{propertyDetails,roadWidth}'='26.5'
  and listed->'facilities' ? 'electrification','public resale plot exposes calculated price, dimensions and facilities');
 listed := public.get_property(project_id)->'property';
 perform pg_temp.assert_true(listed#>>'{propertyDetails,roadWidth}'='42' and listed#>>'{projectPricing,pricePerSqft}'='3000'
  and listed#>'{projectPricing,unitConfigurations}'='{}' and not (listed->'facilities' ? 'electrification'),
  'new project plot saves separately without dimensions, BHKs or electrification');
 perform pg_temp.assert_true(listed#>'{projectPricing,plotSizes}'='["1500","2000","3000"]', 'all plot sizes survive the public read');
 perform public.save_property(gen_random_uuid(),project||'{"projectPricing":{"pricePerSqft":"3500","plotSizes":["2000","3200"]}}','[]',project_id,1);
 listed := public.get_property(project_id)->'property';
 perform pg_temp.assert_true(listed#>'{projectPricing,plotSizes}'='["2000","3200"]' and listed#>>'{projectPricing,pricePerSqft}'='3500',
  'plot sizes can be removed or edited with the rate');
 perform public.save_property(gen_random_uuid(),project||'{"projectPricing":{"pricePerSqft":"3500"}}','[]',project_id,2);
 perform pg_temp.assert_true(public.get_property(project_id)#>'{property,projectPricing,plotSizes}' is null, 'all plot sizes can be cleared');
 perform public.save_property(gen_random_uuid(),resale||'{"commonInfo":{"facing":"NORTH"}}','[]',resale_id,1);
 listed := public.get_property(resale_id)->'property';
 perform pg_temp.assert_true(listed#>>'{propertyDetails,roadWidth}' is null and listed->'facilities' ? 'electrification',
  'clearing road width preserves electrification');
end $$;
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('RESALE_PLOT')
 || '{"price":"1"}','[]',null,null,gen_random_uuid())$s$,'22023','tampered resale price rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('NEW_PROJECT_PLOT')
 || '{"commonInfo":{"roadWidth":"0"}}','[]',null,null,gen_random_uuid())$s$,'22023','zero plot road width rejected');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('NEW_PROJECT_PLOT')
 || '{"projectPricing":{"plotSizes":["1500"]}}','[]',null,null,gen_random_uuid())$s$,'22023','plot sizes require a rate');
select pg_temp.expect_error($s$select public.save_property(gen_random_uuid(),pg_temp.property_fixture('NEW_PROJECT_PLOT')
 || '{"projectPricing":{"pricePerSqft":"2500","plotSizes":["0"]}}','[]',null,null,gen_random_uuid())$s$,'22023','invalid plot size rejected');
reset role;
select 'PASS: protected writes, all 19 subtypes, strict JSON/arrays, retries, versions, rollback and inquiry retention';
select 'PASS: plot price, editable measurements, facilities and public projection';
rollback;
