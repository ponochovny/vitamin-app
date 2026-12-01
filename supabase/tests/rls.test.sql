begin;

select plan(28);

insert into auth.users (id, aud, role, email)
values
	('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rls-user-a@example.test'),
	('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rls-user-b@example.test'),
	('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'rls-user-c@example.test');

insert into public.profiles (id)
values
	('10000000-0000-4000-8000-000000000001'),
	('10000000-0000-4000-8000-000000000002');

insert into public.products (user_id, name, quantity, chars)
values
	('10000000-0000-4000-8000-000000000001', 'Product A', 100, '{}'),
	('10000000-0000-4000-8000-000000000002', 'Product B', 100, '{}');

insert into public.diary_entries (user_id, entry_date, quantity)
values
	('10000000-0000-4000-8000-000000000001', current_date, 1),
	('10000000-0000-4000-8000-000000000002', current_date, 1);

insert into public.goals (user_id, kind, target, unit)
values
	('10000000-0000-4000-8000-000000000001', 'calories', 2000, 'kcal'),
	('10000000-0000-4000-8000-000000000002', 'calories', 2000, 'kcal');

insert into public.wellbeing_entries (user_id, kind, value, recorded_at)
values
	('10000000-0000-4000-8000-000000000001', 'mood', '{"period":"morning","mood":3}', now()),
	('10000000-0000-4000-8000-000000000002', 'mood', '{"period":"morning","mood":3}', now());

insert into public.drinks (user_id, kind, volume_ml, recorded_at)
values
	('10000000-0000-4000-8000-000000000001', 'water', 250, now()),
	('10000000-0000-4000-8000-000000000002', 'water', 250, now());

insert into public.activities (user_id, kind, recorded_at)
values
	('10000000-0000-4000-8000-000000000001', 'walk', now()),
	('10000000-0000-4000-8000-000000000002', 'walk', now());

insert into public.logs (id, user_id, date, quantity)
values
	('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', current_date, 1),
	('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', current_date, 1),
	('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', current_date, 1);

insert into public.meal_reminder_settings (user_id)
values
	('10000000-0000-4000-8000-000000000001'),
	('10000000-0000-4000-8000-000000000002');

insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
values
	('10000000-0000-4000-8000-000000000001', 'https://fcm.googleapis.com/fcm/send/rls-user-a', 'key-a', 'auth-a'),
	('10000000-0000-4000-8000-000000000002', 'https://fcm.googleapis.com/fcm/send/rls-user-b', 'key-b', 'auth-b');

insert into public.meal_reminder_deliveries (user_id, reminder_date, period)
values
	('10000000-0000-4000-8000-000000000001', current_date, 'morning'),
	('10000000-0000-4000-8000-000000000002', current_date, 'morning');

insert into public.user_drink_types (user_id, kind, name)
values
	('10000000-0000-4000-8000-000000000001', 'coffee', 'Coffee A'),
	('10000000-0000-4000-8000-000000000002', 'tea', 'Tea B');

insert into public.reaction_observations (user_id, food_log_id, observed_at)
values
	('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', now()),
	('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', now());

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

select is((select count(*)::int from public.profiles), 1, 'users only see their own profile');
select is((select count(*)::int from public.products), 1, 'users only see their own products');
select is((select count(*)::int from public.diary_entries), 1, 'users only see their own diary entries');
select is((select count(*)::int from public.goals), 1, 'users only see their own goals');
select is((select count(*)::int from public.wellbeing_entries), 1, 'users only see their own wellbeing entries');
select is((select count(*)::int from public.drinks), 1, 'users only see their own drinks');
select is((select count(*)::int from public.activities), 1, 'users only see their own activities');
select is((select count(*)::int from public.logs), 1, 'users only see their own food logs');
select is((select count(*)::int from public.meal_reminder_settings), 1, 'users only see their own reminder settings');
select is((select count(*)::int from public.push_subscriptions), 1, 'users only see their own push subscriptions');
select is((select count(*)::int from public.user_drink_types), 1, 'users only see their own drink types');
select is((select count(*)::int from public.reaction_observations), 1, 'observations are limited to owned food logs');

select lives_ok(
	$$insert into public.user_drink_types (user_id, kind, name)
	  values ('10000000-0000-4000-8000-000000000001', 'alcohol', 'Wine')$$,
	'users can add custom alcohol types'
);

select throws_ok(
	$$insert into public.profiles (id)
	  values ('10000000-0000-4000-8000-000000000003')$$,
	'42501',
	null,
	'users cannot insert profiles for another user'
);

select throws_ok(
	$$insert into public.products (user_id, name, quantity, chars)
	  values ('10000000-0000-4000-8000-000000000003', 'Foreign product', 100, '{}')$$,
	'42501',
	null,
	'users cannot insert products for another user'
);

select throws_ok(
	$$insert into public.diary_entries (user_id, entry_date, quantity)
	  values ('10000000-0000-4000-8000-000000000003', current_date, 1)$$,
	'42501',
	null,
	'users cannot insert diary entries for another user'
);

select throws_ok(
	$$insert into public.goals (user_id, kind, target, unit)
	  values ('10000000-0000-4000-8000-000000000003', 'calories', 2000, 'kcal')$$,
	'42501',
	null,
	'users cannot insert goals for another user'
);

select throws_ok(
	$$insert into public.wellbeing_entries (user_id, kind, value, recorded_at)
	  values ('10000000-0000-4000-8000-000000000003', 'mood', '{"period":"day","mood":3}', now())$$,
	'42501',
	null,
	'users cannot insert wellbeing entries for another user'
);

select throws_ok(
	$$insert into public.drinks (user_id, kind, volume_ml, recorded_at)
	  values ('10000000-0000-4000-8000-000000000003', 'water', 250, now())$$,
	'42501',
	null,
	'users cannot insert drinks for another user'
);

select throws_ok(
	$$insert into public.activities (user_id, kind, recorded_at)
	  values ('10000000-0000-4000-8000-000000000003', 'walk', now())$$,
	'42501',
	null,
	'users cannot insert activities for another user'
);

select throws_ok(
	$$insert into public.logs (user_id, date, quantity)
	  values ('10000000-0000-4000-8000-000000000003', current_date, 1)$$,
	'42501',
	null,
	'users cannot insert food logs for another user'
);

select throws_ok(
	$$insert into public.meal_reminder_settings (user_id)
	  values ('10000000-0000-4000-8000-000000000003')$$,
	'42501',
	null,
	'users cannot insert reminder settings for another user'
);

select throws_ok(
	$$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
	  values ('10000000-0000-4000-8000-000000000003', 'https://fcm.googleapis.com/fcm/send/rls-user-c', 'key-c', 'auth-c')$$,
	'42501',
	null,
	'users cannot insert push subscriptions for another user'
);

select throws_ok(
	$$insert into public.user_drink_types (user_id, kind, name)
	  values ('10000000-0000-4000-8000-000000000003', 'coffee', 'Coffee C')$$,
	'42501',
	null,
	'users cannot insert drink types for another user'
);

select throws_ok(
	$$insert into public.reaction_observations (user_id, food_log_id, observed_at)
	  values ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', now())$$,
	'42501',
	null,
	'users cannot insert observations for another user'
);

select throws_ok(
	$$insert into public.reaction_observations (user_id, food_log_id, observed_at)
	  values ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', now())$$,
	'42501',
	null,
	'observations cannot reference another user food log'
);

select throws_ok(
	'select * from public.meal_reminder_deliveries',
	'42501',
	null,
	'reminder deliveries are not readable by authenticated users'
);

select throws_ok(
	$$insert into public.meal_reminder_deliveries (user_id, reminder_date, period)
	  values ('10000000-0000-4000-8000-000000000001', current_date, 'evening')$$,
	'42501',
	null,
	'reminder deliveries cannot be written by authenticated users'
);

select * from finish();
rollback;
