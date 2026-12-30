-- Abitudini che si ripetono: solo colonne nuove, quelle che ci sono già restano "ogni giorno" (ripeti vuoto).
-- ripeti: { ogni: 'giorno'|'settimana'|'mese', giorni: [0-6, 0 = domenica], passo: 2 (una settimana sì e una no), giorno: 1-31, dal, al, salta: [date] }
alter table public.gs_vita_abitudini
  add column if not exists ripeti jsonb,
  add column if not exists dur integer,
  add column if not exists cat text,
  add column if not exists note text;
