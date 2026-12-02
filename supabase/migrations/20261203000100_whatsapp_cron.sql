create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('khairyat-whatsapp-tick', '* * * * *', $$
  select net.http_post(
    url := configuration.url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', configuration.secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from (
    select (select decrypted_secret from vault.decrypted_secrets where name = 'khairyat_tick_url' limit 1) as url,
           (select decrypted_secret from vault.decrypted_secrets where name = 'khairyat_cron_secret' limit 1) as secret
  ) configuration
  where nullif(configuration.url, '') is not null and nullif(configuration.secret, '') is not null;
$$);
