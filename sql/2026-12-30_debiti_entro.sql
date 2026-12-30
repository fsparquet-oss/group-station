-- Debiti: mese entro cui Fabio vuole chiudere tutto (vale fino alla fine di quel mese)
alter table public.gs_vita_impostazioni add column if not exists debiti_entro date;
