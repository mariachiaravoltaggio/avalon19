-- Giornata di una persona: una sola per persona e data. Le giornate senza dati non sono salvate.
-- Richiede la tabella dbo.employees.
CREATE TABLE [dbo].[work_days]
(
    [id]          BIGINT             IDENTITY (1, 1) NOT NULL,
    [employee_id] SMALLINT           NOT NULL,  -- stesso tipo di employees.id (short in intranet)
    [date]        DATE               NOT NULL,
    -- Worked = giornata con orari (in work_intervals); le altre sono giornate segnate senza orari
    [status]      NVARCHAR (20)      NOT NULL,
    -- 1 se la giornata è stata modificata a mano dalla UI
    [edited]      BIT                NOT NULL,
    [updated_at]  DATETIMEOFFSET (7) NOT NULL,
    -- claim "sub" di chi ha modificato
    [updated_by]  NVARCHAR (200)     NULL,

    CONSTRAINT [pk_work_days] PRIMARY KEY CLUSTERED ([id] ASC),
    CONSTRAINT [fk_work_days_employees_employee_id] FOREIGN KEY ([employee_id])
        REFERENCES [dbo].[employees] ([id]) ON DELETE CASCADE,
    CONSTRAINT [ck_work_days_status] CHECK ([status] IN (N'Worked', N'Present', N'Absent', N'Remote', N'Support'))
);
GO

CREATE UNIQUE NONCLUSTERED INDEX [ix_work_days_employee_id_date]
    ON [dbo].[work_days] ([employee_id] ASC, [date] ASC);
GO
