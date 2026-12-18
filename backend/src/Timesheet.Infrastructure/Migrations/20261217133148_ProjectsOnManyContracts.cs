using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Timesheet.Infrastructure.Migrations
{
    /// <summary>
    /// Progetti su più contratti: projects.contract_id diventa la tabella contract_projects
    /// e ogni intervallo registra il contratto (work_intervals.contract_id).
    /// I dati esistenti sono conservati: ogni progetto resta sul suo contratto e i suoi intervalli vanno su quel contratto.
    /// </summary>
    public partial class ProjectsOnManyContracts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. nuova tabella molti a molti
            migrationBuilder.CreateTable(
                name: "contract_projects",
                columns: table => new
                {
                    contract_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    project_id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_contract_projects", x => new { x.contract_id, x.project_id });
                    table.ForeignKey(
                        name: "fk_contract_projects_contracts_contract_id",
                        column: x => x.contract_id,
                        principalTable: "contracts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_contract_projects_projects_project_id",
                        column: x => x.project_id,
                        principalTable: "projects",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_contract_projects_project_id",
                table: "contract_projects",
                column: "project_id");

            // 2. ogni progetto resta sul contratto che aveva
            migrationBuilder.Sql("INSERT INTO contract_projects (contract_id, project_id) SELECT contract_id, id FROM projects;");

            // 3. contratto sugli intervalli: quello del progetto
            migrationBuilder.AddColumn<string>(
                name: "contract_id",
                table: "work_intervals",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.Sql("UPDATE work_intervals AS wi SET contract_id = p.contract_id FROM projects AS p WHERE wi.project_id = p.id;");

            migrationBuilder.CreateIndex(
                name: "ix_work_intervals_contract_id_project_id",
                table: "work_intervals",
                columns: new[] { "contract_id", "project_id" });

            migrationBuilder.AddCheckConstraint(
                name: "ck_work_intervals_contract_needs_project",
                table: "work_intervals",
                sql: "contract_id IS NULL OR project_id IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "fk_work_intervals_contract_projects_contract_id_project_id",
                table: "work_intervals",
                columns: new[] { "contract_id", "project_id" },
                principalTable: "contract_projects",
                principalColumns: new[] { "contract_id", "project_id" },
                onDelete: ReferentialAction.Restrict);

            // 4. via la vecchia colonna
            migrationBuilder.DropForeignKey(
                name: "fk_projects_contracts_contract_id",
                table: "projects");

            migrationBuilder.DropIndex(
                name: "ix_projects_contract_id",
                table: "projects");

            migrationBuilder.DropColumn(
                name: "contract_id",
                table: "projects");
        }

        /// <summary>
        /// Torna a un contratto per progetto: tiene il primo in ordine alfabetico.
        /// Il contratto registrato sugli intervalli si perde.
        /// </summary>
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "contract_id",
                table: "projects",
                type: "character varying(20)",
                nullable: true);

            migrationBuilder.Sql("UPDATE projects AS p SET contract_id = (SELECT MIN(cp.contract_id) FROM contract_projects AS cp WHERE cp.project_id = p.id);");

            migrationBuilder.AlterColumn<string>(
                name: "contract_id",
                table: "projects",
                type: "character varying(20)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_projects_contract_id",
                table: "projects",
                column: "contract_id");

            migrationBuilder.AddForeignKey(
                name: "fk_projects_contracts_contract_id",
                table: "projects",
                column: "contract_id",
                principalTable: "contracts",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.DropForeignKey(
                name: "fk_work_intervals_contract_projects_contract_id_project_id",
                table: "work_intervals");

            migrationBuilder.DropIndex(
                name: "ix_work_intervals_contract_id_project_id",
                table: "work_intervals");

            migrationBuilder.DropCheckConstraint(
                name: "ck_work_intervals_contract_needs_project",
                table: "work_intervals");

            migrationBuilder.DropColumn(
                name: "contract_id",
                table: "work_intervals");

            migrationBuilder.DropTable(
                name: "contract_projects");
        }
    }
}
