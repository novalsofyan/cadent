package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "0001_01_01_000003_create_kanban_tables", Run: createKanbanTables},
	{Name: "0001_01_01_000004_create_organization_tables", Run: createOrganizationTables},
	{Name: "0001_01_01_000005_create_collaboration_tables", Run: createCollaborationTables},
	{Name: "0001_01_01_000006_create_role_and_subtask_tables", Run: createRoleAndSubtaskTables},
	{Name: "0001_01_01_000007_board_ids_to_uuid", Run: boardIDsToUUID},
	{Name: "0001_01_01_000008_organization_ids_to_uuid", Run: organizationIDsToUUID},
}
