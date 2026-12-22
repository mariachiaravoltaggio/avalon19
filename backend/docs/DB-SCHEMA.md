# Schema del database (PostgreSQL)

Ricavato dalle migrazioni (`20261214084125_Initial`, `20261217133148_ProjectsOnManyContracts`, `20261218092019_EmployeesOnContracts`, `20261221153057_UsersFromClaims`) e da `TimesheetDbContext`. Nomi in snake_case (EF Core + `UseSnakeCaseNamingConvention`).
Se cambi il modello e aggiungi una migrazione, aggiorna anche questo file.

## Diagramma

```mermaid
erDiagram
    contracts ||--o{ contract_projects : "contract_id (RESTRICT)"
    projects  ||--o{ contract_projects : "project_id (CASCADE)"
    employees ||--o{ employee_contracts : "employee_id (CASCADE)"
    contracts ||--o{ employee_contracts : "contract_id (RESTRICT)"
    employees ||--o{ work_days : "employee_id (CASCADE)"
    work_days ||--o{ work_intervals : "work_day_id (CASCADE)"
    projects  |o--o{ work_intervals : "project_id (RESTRICT)"
    contract_projects |o--o{ work_intervals : "contract_id + project_id (RESTRICT)"

    contracts {
        varchar(20) id PK
        varchar(200) name
        varchar(200) sid "nullable, responsabile (claim sid)"
    }
    projects {
        varchar(20) id PK
        varchar(20) code UK
        varchar(200) name
        varchar(50) color "nullable"
    }
    contract_projects {
        varchar(20) contract_id PK,FK
        varchar(20) project_id PK,FK
    }
    employees {
        integer id PK "non generato"
        varchar(100) first_name
        varchar(100) last_name
        varchar(100) role
        varchar(100) account UK "nullable, sub senza EXT//"
    }
    employee_contracts {
        integer employee_id PK,FK
        varchar(20) contract_id PK,FK
    }
    work_days {
        bigint id PK "identity"
        integer employee_id FK
        date date
        varchar(20) status "Worked|Present|Absent|Remote|Support"
        boolean edited
        timestamptz updated_at
        varchar(200) updated_by "nullable"
    }
    work_intervals {
        bigint id PK "identity"
        bigint work_day_id FK
        varchar(20) project_id FK "nullable"
        varchar(20) contract_id FK "nullable"
        time start "nullable"
        time end "nullable"
    }
```

> In VS Code il diagramma si vede nell'anteprima Markdown (`Ctrl+Shift+V`) con un'estensione Mermaid,
> ad esempio *Markdown Preview Mermaid Support*. Su GitHub si vede senza estensioni.

## Tabelle

### Anagrafiche

**contracts**: contratti (es. BAD, CVR, INT).

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| id | varchar(20) | no | PK |
| name | varchar(200) | no | |
| sid | varchar(200) | sì | indice `ix_contracts_sid`. Sid del responsabile: chi ha `canReadContratti`/`canWriteContratti` = OWN e questo claim sid vede il contratto |

**projects**: progetti. Un progetto può far parte di più contratti (tabella `contract_projects`).

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| id | varchar(20) | no | PK |
| code | varchar(20) | no | indice unico `ix_projects_code` |
| name | varchar(200) | no | |
| color | varchar(50) | sì | colore in UI |

**contract_projects**: progetti di ogni contratto (molti a molti). Ogni riga è una coppia contratto+progetto:
è su questa coppia che si registrano le ore e che valgono i permessi per contratto.

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| contract_id | varchar(20) | no | PK, FK → contracts.id, RESTRICT (un contratto con progetti non si cancella) |
| project_id | varchar(20) | no | PK, FK → projects.id, CASCADE |

**employees**: persone del timesheet. L'id è assegnato dall'esterno, non dal database.

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| id | integer | no | PK, non generato |
| first_name | varchar(100) | no | |
| last_name | varchar(100) | no | |
| role | varchar(100) | no | ruolo lavorativo (testo libero) |
| account | varchar(100) | sì | indice unico `ix_employees_account`. Account del consulente: claim `sub` del token senza il prefisso `EXT//`. Chi accede con questo account vede e compila solo il proprio timesheet |

**employee_contracts**: contratti assegnati a ogni persona. La persona lavora su tutti i progetti dei suoi contratti, e le sue ore vanno solo su questi contratti (controllo nell'API, non nel database).

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| employee_id | integer | no | PK, FK → employees.id, CASCADE |
| contract_id | varchar(20) | no | PK, FK → contracts.id, RESTRICT (un contratto con persone assegnate non si cancella) |

### Timesheet

**work_days**: una giornata di una persona. Le giornate senza dati non sono salvate.

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| id | bigint | no | PK, identity |
| employee_id | integer | no | FK → employees.id, CASCADE |
| date | date | no | unico con employee_id (`ix_work_days_employee_id_date`) |
| status | varchar(20) | no | `Worked` (con orari), `Present`, `Absent`, `Remote`, `Support` |
| edited | boolean | no | true se modificata a mano dalla UI |
| updated_at | timestamptz | no | |
| updated_by | varchar(200) | sì | claim `sub` di chi ha modificato |

**work_intervals**: fasce orarie di una giornata, ciascuna su un progetto di un contratto. Se manca progetto, inizio o fine, l'intervallo è "incompleto": viene salvato ma non conta nel totale.

| Colonna | Tipo | Null | Note |
|---|---|---|---|
| id | bigint | no | PK, identity |
| work_day_id | bigint | no | FK → work_days.id, CASCADE |
| project_id | varchar(20) | sì | FK → projects.id, RESTRICT |
| contract_id | varchar(20) | sì | contratto su cui vanno le ore; (contract_id, project_id) FK → contract_projects, RESTRICT. Vincolo `ck_work_intervals_contract_needs_project`: niente contratto senza progetto |
| start | time | sì | |
| end | time | sì | |

### Utenti e permessi

Gli utenti non sono salvati nel database: i permessi arrivano dai claim del token
(`canReadContratti`, `canWriteContratti`, sid, `Progetti`, vedi il README).
Con OWN i contratti dell'utente sono quelli con `contracts.sid` uguale al claim sid.
Solo i consulenti esistono come persone, collegati con `employees.account`.
Le tabelle `users`, `user_contract_grants`, `user_project_grants` e `user_project_denies`
sono state eliminate dalla migrazione `20261221153057_UsersFromClaims`.

## Indici

| Indice | Tabella | Colonne | Unico |
|---|---|---|---|
| ix_contracts_sid | contracts | sid | |
| ix_projects_code | projects | code | sì |
| ix_employees_account | employees | account | sì |
| ix_contract_projects_project_id | contract_projects | project_id | |
| ix_employee_contracts_contract_id | employee_contracts | contract_id | |
| ix_work_days_employee_id_date | work_days | employee_id, date | sì |
| ix_work_intervals_work_day_id | work_intervals | work_day_id | |
| ix_work_intervals_project_id | work_intervals | project_id | |
| ix_work_intervals_contract_id_project_id | work_intervals | contract_id, project_id | |

Le PK hanno i loro indici impliciti (`pk_<tabella>`).
