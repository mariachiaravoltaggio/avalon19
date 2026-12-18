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
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<UserContractGrant> UserContractGrants => Set<UserContractGrant>();
    public DbSet<UserProjectGrant> UserProjectGrants => Set<UserProjectGrant>();
    public DbSet<UserProjectDeny> UserProjectDenies => Set<UserProjectDeny>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Contract>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(20);
            e.Property(x => x.Name).HasMaxLength(200);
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
        });

        // persone -> contratti (molti a molti): un contratto con persone assegnate non si cancella
        b.Entity<EmployeeContract>(e =>
        {
            e.HasKey(x => new { x.EmployeeId, x.ContractId });
            e.Property(x => x.ContractId).HasMaxLength(20);
            e.HasOne<Employee>().WithMany(x => x.Contracts).HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Contract).WithMany().HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<WorkDay>(e =>
        {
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
            e.HasKey(x => x.Id);
            e.Ignore(x => x.HasTimes);
            e.Property(x => x.ContractId).HasMaxLength(20);
            e.HasOne(x => x.Project).WithMany().HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Restrict);
            // la coppia contratto+progetto deve esistere (non controllata se una delle due è null)
            e.HasOne<ContractProject>().WithMany().HasForeignKey(x => new { x.ContractId, x.ProjectId }).OnDelete(DeleteBehavior.Restrict);
            // niente contratto senza progetto
            e.ToTable(t => t.HasCheckConstraint("ck_work_intervals_contract_needs_project", "contract_id IS NULL OR project_id IS NOT NULL"));
        });

        b.Entity<AppUser>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(200);
            e.Property(x => x.Name).HasMaxLength(200);
            e.Property(x => x.Role).HasConversion<string>().HasMaxLength(20);
            e.HasMany(x => x.ContractGrants).WithOne().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.ProjectGrants).WithOne().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.ProjectDenies).WithOne().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Employee>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<UserContractGrant>(e =>
        {
            e.HasKey(x => new { x.UserId, x.ContractId });
            e.HasOne<Contract>().WithMany().HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<UserProjectGrant>(e =>
        {
            e.HasKey(x => new { x.UserId, x.ProjectId });
            e.HasOne<Project>().WithMany().HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<UserProjectDeny>(e =>
        {
            e.HasKey(x => new { x.UserId, x.ProjectId });
            e.HasOne<Project>().WithMany().HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
