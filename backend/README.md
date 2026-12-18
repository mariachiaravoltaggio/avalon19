# Timesheet API (.NET 8 + PostgreSQL)

Backend del timesheet Angular (`/apps/timesheet`). Implementa il contratto descritto in
`src/app/apps/timesheet/models/timesheet.dto.ts`.

## Struttura

| Progetto | Contenuto |
|---|---|
| `src/Timesheet.Domain` | entità (contratti, progetti, persone, giornate, intervalli, utenti e claim), festività |
| `src/Timesheet.Infrastructure` | `TimesheetDbContext` (EF Core 8, Npgsql, snake_case), migrazioni, seed demo |
| `src/Timesheet.Api` | minimal API `/api/timesheet/*`, autenticazione, regole di visibilità |
| `tests/Timesheet.Api.Tests` | test di integrazione (SQLite in memoria) |

## Avvio

1. **Database**: uno dei due.
   - Docker: `docker compose up -d` (PostgreSQL 16 sulla porta 5434, utente/password `timesheet`;
     è la connection string di `appsettings.Development.json`).
   - PostgreSQL già installato: crea il database e imposta la connection string senza metterla nei file:
     ```
     dotnet user-secrets --project src/Timesheet.Api set "ConnectionStrings:Timesheet" "Host=localhost;Port=5432;Database=timesheet;Username=postgres;Password=<la tua password>"
     ```
2. **API**: `dotnet run --project src/Timesheet.Api` → http://localhost:5080/swagger.
   In Development all'avvio applica le migrazioni e, se il database è vuoto, carica anagrafiche,
   utenti demo e 3 mesi di timesheet generati.
3. **Frontend**: in `src/app/apps/timesheet/mock/mock.config.ts` metti `USE_MOCK_API = false`, poi `npm start`.
   `proxy.conf.json` inoltra `/api` a `http://localhost:5080`.

## Autenticazione

- **Produzione**: JWT bearer (`Auth:Authority`, `Auth:Audience`). Il claim `sub` deve corrispondere a
  `users.id`; se l'utente non è in tabella la risposta è 403.
- **Sviluppo**: header `X-Debug-User` (`admin`, `editor`, `viewer`); senza header vale
  `Auth:DevUser`. Il frontend lo invia dalla select utenti. Questo header non è mai accettato fuori da Development.

| Utente | Ruolo | Visibilità | Scrittura |
|---|---|---|---|
| `admin` Anna Conti | admin | tutto | sì |
| `editor` Marco Neri | user | tutti i contratti tranne P7, P8, P30 | sì |
| `viewer` Paolo Verdi | consultant | solo se stesso (persona 21), con tutti i progetti dei contratti in cui lavora (BAD, CVR, INT) | sì, solo le proprie giornate |

## Regole

- Un progetto può far parte di più contratti (`contract_projects`). Ogni intervallo registra il contratto
  su cui vanno le ore (`contractId`): i permessi e il filtro per contratto valgono per la coppia contratto+progetto.
- Le persone sono assegnate ai contratti (`employee_contracts`) e possono lavorare su tutti i loro progetti.
  Le ore di una persona si registrano solo su un contratto a lei assegnato, anche quando scrive l'admin: altrimenti 400.
- Un permesso sul contratto A copre le coppie di A: se il progetto P è anche sul contratto B, le ore di P registrate su B
  restano nascoste. Un permesso sul singolo progetto copre il progetto su tutti i suoi contratti.
- In scrittura `contractId` si può omettere solo se il progetto è su un solo contratto visibile all'utente e assegnato
  alla persona (lo ricava il server); altrimenti 400. Contratto senza progetto, o progetto che non fa parte del contratto: 400.
- Un utente non admin collegato a una persona (`users.employee_id`) vede solo il proprio timesheet. Vede i contratti
  assegnati alla persona con tutti i loro progetti
  (permessi e contratti concessi all'utente non contano; le esclusioni sì).
- Le persone visibili sono: tutte per l'admin; se stesso per chi è collegato a una persona; nessuna per il consulente
  senza persona; per gli altri, chi è assegnato ad almeno un contratto con coppie accessibili.
- Gli intervalli delle coppie senza claim vengono restituiti come `{ projectId: null, contractId: null, start, end, restricted: true }`.
- `PUT` e `bulk` sostituiscono solo gli intervalli accessibili; quelli nascosti restano.
  Se gli orari si sovrappongono a fasce nascoste, o si segna presenza/assenza su una giornata
  che ne contiene, la risposta è **409** `ConflictDto`, che riporta solo le fasce orarie.
- `DELETE` toglie gli intervalli accessibili; se la giornata resta vuota viene eliminata.
- Il bulk è tutto o niente.
- La risposta è 403 se l'utente è in sola lettura o se la persona non è visibile; 400 per orari non validi, fine ≤ inizio o intervalli sovrapposti.

## Comandi utili

```
dotnet test
dotnet tool restore
dotnet ef migrations add <Nome> --project src/Timesheet.Infrastructure --startup-project src/Timesheet.Api --output-dir Migrations
```
