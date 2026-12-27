-- Nettoyages de sécurité après l'audit du 26 décembre 2026. Aucun changement visible pour les utilisateurs.

-- 1. Droits d'écriture inutiles : déjà bloqués par RLS (aucune politique d'écriture), retirés par prudence.
--    Les écritures passent par les fonctions du serveur, qui ne sont pas concernées.
revoke insert, update, delete, truncate, references, trigger
  on public.categories, public.lieux, public.maj, public.meteo_requetes, public.reglages, public.sources
  from anon, authenticated;

-- 2. Fonctions de modération : réservées aux comptes connectés (la console). Elles vérifiaient déjà le rôle.
revoke execute on function public.acces_insecurite() from public, anon;
revoke execute on function public.acces_insecurite_organisme(bigint, boolean) from public, anon;
revoke execute on function public.effacer_precisions(bigint) from public, anon;
revoke execute on function public.traiter_fait(bigint, text) from public, anon;
revoke execute on function public.traiter_repere(bigint, boolean, text) from public, anon;
grant execute on function public.acces_insecurite(), public.acces_insecurite_organisme(bigint, boolean),
  public.effacer_precisions(bigint), public.traiter_fait(bigint, text), public.traiter_repere(bigint, boolean, text)
  to authenticated;
--    Anciennes versions remplacées par deposer_signalement_v2, mes_pannes_v2 et pannes_actives_v3 :
--    plus personne ne les appelle, on les ferme (elles restent dans la base, rien n'est supprimé).
revoke execute on function public.deposer_signalement(text, integer, text, text, text, double precision, double precision, text, text) from public, anon, authenticated;
revoke execute on function public.mes_pannes(text) from public, anon, authenticated;
revoke execute on function public.pannes_actives() from public, anon, authenticated;
revoke execute on function public.pannes_actives_v2() from public, anon, authenticated;

-- 3. Photos : l'application les compresse (1600 px, JPEG) à quelques centaines de Ko au plus.
--    Taille maximale ramenée de 5 Mo à 1,5 Mo, et au plus 20 dépôts par heure et 100 par jour pour tout le monde,
--    pour qu'un script ne puisse pas remplir le stockage de l'offre gratuite (1 Go).
update storage.buckets set file_size_limit = 1572864 where id = 'photos';

create or replace function public.depot_photo_autorise()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from storage.objects where bucket_id = 'photos' and created_at > now() - interval '1 hour') < 20
     and (select count(*) from storage.objects where bucket_id = 'photos' and created_at > now() - interval '1 day') < 100;
$$;
revoke execute on function public.depot_photo_autorise() from public;
grant execute on function public.depot_photo_autorise() to anon, authenticated;

drop policy if exists "depot photo signalement" on storage.objects;
create policy "depot photo signalement" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'signalements'
    and name ~ '^signalements/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'
    and public.depot_photo_autorise()
  );

-- 4. Météo : si la demande à Open-Meteo a échoué (service surchargé, coupure), un nouvel essai
--    10 minutes après le traitement, au lieu d'attendre 3 heures.
create or replace function public.meteo_reessayer()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r record;
begin
  select * into r from meteo_requetes order by cree_le desc limit 1;
  if r.id is null or r.traite_le is null or not (r.bilan ? 'erreur') or r.cree_le < now() - interval '1 hour' then
    return 'rien à refaire';
  end if;
  perform meteo_demander();
  return 'nouvel essai demandé';
end;
$$;
revoke execute on function public.meteo_reessayer() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname in ('meteo-reessai-3h', 'meteo-reessai-traitement-3h');
select cron.schedule('meteo-reessai-3h', '19 */3 * * *', 'select public.meteo_reessayer()');
select cron.schedule('meteo-reessai-traitement-3h', '21 */3 * * *', 'select public.meteo_traiter()');
