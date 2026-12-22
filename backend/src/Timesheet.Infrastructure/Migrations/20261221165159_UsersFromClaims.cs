using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Timesheet.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UsersFromClaims : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "user_contract_grants");

            migrationBuilder.DropTable(
                name: "user_project_denies");

            migrationBuilder.DropTable(
                name: "user_project_grants");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.AddColumn<string>(
                name: "account",
                table: "employees",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "sid",
                table: "contracts",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_employees_account",
                table: "employees",
                column: "account",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_contracts_sid",
                table: "contracts",
                column: "sid");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_employees_account",
                table: "employees");

            migrationBuilder.DropIndex(
                name: "ix_contracts_sid",
                table: "contracts");

            migrationBuilder.DropColumn(
                name: "account",
                table: "employees");

            migrationBuilder.DropColumn(
                name: "sid",
                table: "contracts");

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    all_contracts = table.Column<bool>(type: "boolean", nullable: false),
                    can_write = table.Column<bool>(type: "boolean", nullable: false),
                    employee_id = table.Column<int>(type: "integer", nullable: true),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    role = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.id);
                    table.ForeignKey(
                        name: "fk_users_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "user_contract_grants",
                columns: table => new
                {
                    user_id = table.Column<string>(type: "character varying(200)", nullable: false),
                    contract_id = table.Column<string>(type: "character varying(20)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_user_contract_grants", x => new { x.user_id, x.contract_id });
                    table.ForeignKey(
                        name: "fk_user_contract_grants_contracts_contract_id",
                        column: x => x.contract_id,
                        principalTable: "contracts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_user_contract_grants_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_project_denies",
                columns: table => new
                {
                    user_id = table.Column<string>(type: "character varying(200)", nullable: false),
                    project_id = table.Column<string>(type: "character varying(20)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_user_project_denies", x => new { x.user_id, x.project_id });
                    table.ForeignKey(
                        name: "fk_user_project_denies_projects_project_id",
                        column: x => x.project_id,
                        principalTable: "projects",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_user_project_denies_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_project_grants",
                columns: table => new
                {
                    user_id = table.Column<string>(type: "character varying(200)", nullable: false),
                    project_id = table.Column<string>(type: "character varying(20)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_user_project_grants", x => new { x.user_id, x.project_id });
                    table.ForeignKey(
                        name: "fk_user_project_grants_projects_project_id",
                        column: x => x.project_id,
                        principalTable: "projects",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_user_project_grants_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_user_contract_grants_contract_id",
                table: "user_contract_grants",
                column: "contract_id");

            migrationBuilder.CreateIndex(
                name: "ix_user_project_denies_project_id",
                table: "user_project_denies",
                column: "project_id");

            migrationBuilder.CreateIndex(
                name: "ix_user_project_grants_project_id",
                table: "user_project_grants",
                column: "project_id");

            migrationBuilder.CreateIndex(
                name: "ix_users_employee_id",
                table: "users",
                column: "employee_id");
        }
    }
}
