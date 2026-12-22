-- Fascia oraria di una giornata, su un progetto di un contratto.
-- Se manca progetto, inizio o fine l'intervallo è "incompleto": è salvato ma non conta nel totale.
-- Richiede le tabelle dbo.work_days, dbo.projects e dbo.ContrattoProgetto (colonne Contratto, Progetto).
CREATE TABLE [dbo].[work_intervals]
(
    [id]          BIGINT        IDENTITY (1, 1) NOT NULL,
    [work_day_id] BIGINT        NOT NULL,
    [project_id]  NVARCHAR (20) NULL,
    -- contratto su cui vanno le ore: con il progetto deve formare una coppia di contract_projects
    [contract_id] NVARCHAR (20) NULL,
    [start]       TIME (7)      NULL,
    [end]         TIME (7)      NULL,

    CONSTRAINT [pk_work_intervals] PRIMARY KEY CLUSTERED ([id] ASC),
    CONSTRAINT [fk_work_intervals_work_days_work_day_id] FOREIGN KEY ([work_day_id])
        REFERENCES [dbo].[work_days] ([id]) ON DELETE CASCADE,
    -- un progetto con ore registrate non si cancella
    CONSTRAINT [fk_work_intervals_projects_project_id] FOREIGN KEY ([project_id])
        REFERENCES [dbo].[projects] ([id]),
    -- la coppia contratto+progetto deve esistere in ContrattoProgetto (non controllata se una delle due colonne è NULL).
    -- (Contratto, Progetto) deve essere la PK o un indice unico di ContrattoProgetto, con gli stessi tipi di contract_id e project_id.
    CONSTRAINT [fk_work_intervals_contratto_progetto] FOREIGN KEY ([contract_id], [project_id])
        REFERENCES [dbo].[ContrattoProgetto] ([Contratto], [Progetto]),
    -- niente contratto senza progetto
    CONSTRAINT [ck_work_intervals_contract_needs_project] CHECK ([contract_id] IS NULL OR [project_id] IS NOT NULL)
);
GO

CREATE NONCLUSTERED INDEX [ix_work_intervals_work_day_id]
    ON [dbo].[work_intervals] ([work_day_id] ASC);
GO

CREATE NONCLUSTERED INDEX [ix_work_intervals_project_id]
    ON [dbo].[work_intervals] ([project_id] ASC);
GO

CREATE NONCLUSTERED INDEX [ix_work_intervals_contract_id_project_id]
    ON [dbo].[work_intervals] ([contract_id] ASC, [project_id] ASC);
GO
