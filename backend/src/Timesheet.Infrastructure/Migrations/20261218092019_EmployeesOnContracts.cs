using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Timesheet.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EmployeesOnContracts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "employee_contracts",
                columns: table => new
                {
                    employee_id = table.Column<int>(type: "integer", nullable: false),
                    contract_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_employee_contracts", x => new { x.employee_id, x.contract_id });
                    table.ForeignKey(
                        name: "fk_employee_contracts_contracts_contract_id",
                        column: x => x.contract_id,
                        principalTable: "contracts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_employee_contracts_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_employee_contracts_contract_id",
                table: "employee_contracts",
                column: "contract_id");

            // ogni persona va sui contratti dei progetti a cui era assegnata e su quelli dove ha già registrato ore,
            // così vede le stesse coppie di prima e le ore esistenti restano valide
            migrationBuilder.Sql(@"
                INSERT INTO employee_contracts (employee_id, contract_id)
                SELECT ep.employee_id, cp.contract_id
                FROM employee_projects ep JOIN contract_projects cp ON cp.project_id = ep.project_id
                UNION
                SELECT d.employee_id, i.contract_id
                FROM work_days d JOIN work_intervals i ON i.work_day_id = d.id
                WHERE i.contract_id IS NOT NULL;");

            migrationBuilder.DropTable(
                name: "employee_projects");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "employee_projects",
                columns: table => new
                {
                    employee_id = table.Column<int>(type: "integer", nullable: false),
                    project_id = table.Column<string>(type: "character varying(20)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_employee_projects", x => new { x.employee_id, x.project_id });
                    table.ForeignKey(
                        name: "fk_employee_projects_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_employee_projects_projects_project_id",
                        column: x => x.project_id,
                        principalTable: "projects",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_employee_projects_project_id",
                table: "employee_projects",
                column: "project_id");

            // torna all'assegnazione ai progetti: tutti i progetti dei contratti della persona
            migrationBuilder.Sql(@"
                INSERT INTO employee_projects (employee_id, project_id)
                SELECT DISTINCT ec.employee_id, cp.project_id
                FROM employee_contracts ec JOIN contract_projects cp ON cp.contract_id = ec.contract_id;");

            migrationBuilder.DropTable(
                name: "employee_contracts");
        }
    }
}
