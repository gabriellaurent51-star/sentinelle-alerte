-- Un signalement d'habitant arrive au plus au niveau « Normal » (2). Seul un modérateur peut ensuite
-- le passer en « Important » ou « Urgent » en le confirmant. Protège aussi les anciennes versions de
-- l'application, qui notifient le niveau tel qu'il est enregistré.
-- Retour arrière : drop trigger plafond_niveau_citoyen on public.signalements; drop function public.plafonner_niveau_citoyen();

create or replace function public.plafonner_niveau_citoyen()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.origine = 'citoyen' and coalesce(new.statut, '') <> 'confirme' then
    new.niveau := greatest(coalesce(new.niveau, 2), 2);
  end if;
  return new;
end;
$$;

drop trigger if exists plafond_niveau_citoyen on public.signalements;
create trigger plafond_niveau_citoyen
  before insert on public.signalements
  for each row execute function public.plafonner_niveau_citoyen();
