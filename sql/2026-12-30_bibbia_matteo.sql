-- Nuovo giro della Bibbia: Matteo → Apocalisse, poi Genesi → Malachia. Il giro "bibbia" già segnato resta com'è.
insert into gs_vita_piani (persona, nome, inizio) values ('fabio', 'bibbia-matteo', '2027-01-01') on conflict (persona, nome) do nothing;
