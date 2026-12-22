# Timesheet API (.NET 8 + PostgreSQL)

Backend del timesheet Angular (`/apps/timesheet`). Implementa il contratto descritto in
`src/app/apps/timesheet/models/timesheet.dto.ts`.

## Struttura

| Progetto | Contenuto |
|---|---|
| `src/Timesheet.Domain` | entità (contratti, progetti, persone, giornate, intervalli, account dei consulenti), festività |
| `src/Timesheet.Infrastructure` | `TimesheetDbContext` (EF Core 8, Npgsql, snake_case), migrazioni, seed demo |
| `src/Timesheet.Api` | controller `TimesheetController` su `/api/timesheet/*`, autenticazione, regole di visibilità |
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
   sid demo dei contratti (`S-1-5-21-1000-1001` per BAD, CVR, INT; `…-1002` per gli altri), account demo delle persone (`U0001`…`U0021`) e 3 mesi di timesheet generati.
3. **Frontend**: in `src/app/apps/timesheet/mock/mock.config.ts` metti `USE_MOCK_API = false`, poi `npm start`.
   `proxy.conf.json` inoltra `/api` a `http://localhost:5080`.

## Autenticazione e permessi

Gli utenti non sono salvati nel database: tutto arriva dai claim del token.

| Claim | Valore | Significato |
|---|---|---|
| `sub` | utente | per i consulenti `EXT//` + codice: il codice è `employees.account` |
| `canReadContratti` | `ALL` / `OWN` | ALL = tutti i contratti e tutti i progetti (vince su `Progetti`); OWN = i contratti con `contracts.sid` uguale al claim sid. Senza questo claim: 403 |
| `canWriteContratti` | `ALL` / `OWN` | come sopra, per la scrittura. Senza questo claim: sola lettura |
| `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/sid` | sid | per OWN: chiave dei contratti dell'utente (`contracts.sid`) |
| `Progetti` | `ALL` / lista | per OWN: tutti i progetti dei suoi contratti, oppure solo quelli elencati (id, codice o nome) |

La lista dei progetti può arrivare come più claim con lo stesso nome, come valori separati da `,` `;` `|` oppure come array JSON.
Con OWN senza sid o senza `Progetti` l'utente non vede nulla. I nomi dei claim sono in `Auth/TimesheetClaims.cs`.

- **Consulente**: il `sub` senza `EXT//` è cercato in `employees.account`. Se la persona esiste,
  l'utente vede e compila solo il proprio timesheet, con tutti i progetti dei contratti a cui è assegnato
  (sid e `Progetti` non contano). Un `sub` `EXT//...` senza persona: 403.
- **Altri utenti**: ALL vede tutti i contratti e tutte le persone; OWN vede le coppie contratto+progetto
  dei contratti del proprio sid (filtrate da `Progetti`) e le persone assegnate ad almeno uno di quei contratti.
  Si può leggere ALL e scrivere OWN: le coppie visibili ma non scrivibili restano in sola lettura.
- `GET /me` restituisce `role`: `consultant` (persona), `admin` (`canReadContratti=ALL`) o `user`.

- **Produzione**: JWT bearer (`Auth:Authority`, `Auth:Audience`).
- **Sviluppo**: header `X-Debug-User` con un utente demo oppure i claim per esteso
  (`sub=mario.rossi;sid=S-1-5-21-1000-1001;canReadContratti=OWN;canWriteContratti=OWN;Progetti=ALL`, dove `sid` sta per il claim lungo); senza header vale
  `Auth:DevUser`. Il frontend lo invia dalla select utenti. Questo header non è mai accettato fuori da Development.

| Utente demo | Claim | Visibilità | Scrittura |
|---|---|---|---|
| `admin` Anna Conti | read ALL, write ALL | tutto | sì |
| `editor` Marco Neri | read OWN, write OWN, `sid=S-1-5-21-1000-1002`, Progetti ALL | i contratti con quel sid (ACM, FNR, GSL, LGI, MML, EVR) | sì |
| `viewer` Paolo Verdi | `sub=EXT//U0021`, read OWN, write OWN | solo se stesso (persona 21), con tutti i progetti dei contratti in cui lavora (BAD, CVR, INT) | sì, solo le proprie giornate |

## Regole

- Un progetto può far parte di più contratti (`contract_projects`). Ogni intervallo registra il contratto
  su cui vanno le ore (`contractId`): i permessi e il filtro per contratto valgono per la coppia contratto+progetto.
- Le persone sono assegnate ai contratti (`employee_contracts`) e possono lavorare su tutti i loro progetti.
  Le ore di una persona si registrano solo su un contratto a lei assegnato, anche quando scrive l'admin: altrimenti 400.
- Un permesso sul contratto A copre le coppie di A: se il progetto P è anche sul contratto B, le ore di P registrate su B
  restano nascoste. Un permesso sul singolo progetto copre il progetto su tutti i suoi contratti.
- In scrittura `contractId` si può omettere solo se il progetto è su un solo contratto visibile all'utente e assegnato
  alla persona (lo ricava il server); altrimenti 400. Contratto senza progetto, o progetto che non fa parte del contratto: 400.
- Gli intervalli delle coppie senza claim vengono restituiti come `{ projectId: null, contractId: null, start, end, restricted: true }`.
- `PUT` e `bulk` sostituiscono solo gli intervalli che l'utente può scrivere; quelli nascosti o in sola lettura restano.
  Un intervallo in sola lettura si può rimandare uguale (viene ignorato); se è cambiato la risposta è 403.
  Se gli orari si sovrappongono a fasce nascoste, o si segna presenza/assenza su una giornata
  che ne contiene, la risposta è **409** `ConflictDto`, che riporta solo le fasce orarie.
- `DELETE` toglie gli intervalli che l'utente può scrivere; se la giornata resta vuota viene eliminata.
- Il bulk è tutto o niente.
- La risposta è 403 se l'utente è in sola lettura, se la coppia contratto+progetto non è scrivibile o se la persona non è visibile; 400 per orari non validi, fine ≤ inizio o intervalli sovrapposti.

## Comandi utili

```
dotnet test
dotnet tool restore
dotnet ef migrations add <Nome> --project src/Timesheet.Infrastructure --startup-project src/Timesheet.Api --output-dir Migrations
```
