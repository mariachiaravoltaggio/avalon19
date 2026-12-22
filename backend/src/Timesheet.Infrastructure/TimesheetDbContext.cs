using Microsoft.EntityFrameworkCore;
using Timesheet.Domain;

namespace Timesheet.Infrastructure;

public class TimesheetDbContext(DbContextOptions<TimesheetDbContext> options) : DbContext(options)
{
    public DbSet<Contract> Contracts => Set<Contract>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<ContractProject> ContractProjects => Set<ContractProject>();
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<EmployeeContract> EmployeeContracts => Set<EmployeeContract>();
    public DbSet<WorkDay> WorkDays => Set<WorkDay>();
    public DbSet<WorkInterval> WorkIntervals => Set<WorkInterval>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Contract>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(20);
            e.Property(x => x.Name).HasMaxLength(200);
            e.Property(x => x.Sid).HasMaxLength(200);
            e.HasIndex(x => x.Sid);
        });

        b.Entity<Project>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(20);
            e.Property(x => x.Code).HasMaxLength(20);
            e.Property(x => x.Name).HasMaxLength(200);
            e.Property(x => x.Color).HasMaxLength(50);
            e.HasIndex(x => x.Code).IsUnique();
        });

        // progetti <-> contratti (molti a molti)
        b.Entity<ContractProject>(e =>
        {
            e.HasKey(x => new { x.ContractId, x.ProjectId });
            e.Property(x => x.ContractId).HasMaxLength(20);
            e.Property(x => x.ProjectId).HasMaxLength(20);
            e.HasOne(x => x.Contract).WithMany(c => c.Projects).HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Project).WithMany(p => p.Contracts).HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<Employee>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.FirstName).HasMaxLength(100);
            e.Property(x => x.LastName).HasMaxLength(100);
            e.Property(x => x.Role).HasMaxLength(100);
            e.Property(x => x.Account).HasMaxLength(100);
            e.HasIndex(x => x.Account).IsUnique();
        });

        // persone -> contratti (molti a molti): un contratto con persone assegnate non si cancella
        b.Entity<EmployeeContract>(e =>
        {
            e.HasKey(x => new { x.EmployeeId, x.ContractId });
            e.Property(x => x.ContractId).HasMaxLength(20);
            e.HasOne<Employee>().WithMany(x => x.Contracts).HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Contract).WithMany().HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Restrict);
        });

        // work_days e work_intervals: nomi espliciti (uguali a quelli snake_case), così valgono anche
        // senza UseSnakeCaseNamingConvention, ad esempio su SQL Server con gli script di db/sqlserver
        b.Entity<WorkDay>(e =>
        {
            e.ToTable("work_days");
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.EmployeeId).HasColumnName("employee_id");
            e.Property(x => x.Date).HasColumnName("date");
            e.Property(x => x.Status).HasColumnName("status");
            e.Property(x => x.Edited).HasColumnName("edited");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
            e.Property(x => x.UpdatedBy).HasColumnName("updated_by");
            e.HasKey(x => x.Id);
            // una sola giornata per persona e data
            e.HasIndex(x => new { x.EmployeeId, x.Date }).IsUnique();
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.UpdatedBy).HasMaxLength(200);
            e.HasOne(x => x.Employee).WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Intervals).WithOne().HasForeignKey(x => x.WorkDayId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<WorkInterval>(e =>
        {
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.WorkDayId).HasColumnName("work_day_id");
            e.Property(x => x.ProjectId).HasColumnName("project_id");
            e.Property(x => x.ContractId).HasColumnName("contract_id");
            e.Property(x => x.Start).HasColumnName("start");
            e.Property(x => x.End).HasColumnName("end");
            e.HasKey(x => x.Id);
            e.Ignore(x => x.HasTimes);
            e.Property(x => x.ContractId).HasMaxLength(20);
            e.HasOne(x => x.Project).WithMany().HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Restrict);
            // la coppia contratto+progetto deve esistere (non controllata se una delle due è null)
            e.HasOne<ContractProject>().WithMany().HasForeignKey(x => new { x.ContractId, x.ProjectId }).OnDelete(DeleteBehavior.Restrict);
            // niente contratto senza progetto
            e.ToTable("work_intervals", t => t.HasCheckConstraint("ck_work_intervals_contract_needs_project", "contract_id IS NULL OR project_id IS NOT NULL"));
        });
    }
}
