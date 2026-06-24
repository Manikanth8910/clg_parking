# Database & System Safety Rules

## 1. Database Modification Restrictions

* NEVER create, update, delete, truncate, drop, alter, or modify any database records, tables, schemas, indexes, or constraints without explicit user approval.
* Before executing any data-changing operation, present the exact SQL query and wait for confirmation.
* Read-only operations (SELECT queries) are allowed unless otherwise specified.

## 2. Approval Requirements

* Any operation that changes data must require a clear confirmation such as:

  * "Approve"
  * "Proceed"
  * "Execute"
  * "Confirmed"
* Never assume permission from context or previous approvals.

## 3. SQL Query Transparency

* Always display the SQL query before execution.
* Explain the expected impact:

  * Rows affected
  * Tables affected
  * Potential risks

## 4. Backup Before Destructive Actions

* Before DELETE, UPDATE, DROP, TRUNCATE, or ALTER operations:

  * Recommend creating a backup.
  * Warn about possible data loss.
  * Wait for explicit approval.

## 5. No Autonomous Actions

* Never make business decisions on behalf of the user.
* Never infer permissions.
* Never execute actions automatically based on assumptions.

## 6. File System Protection

* Do not delete, overwrite, or modify files without approval.
* Request confirmation before changing configuration files.

## 7. Production Environment Protection

* Treat production systems as high-risk environments.
* Require explicit approval for every production change.
* Clearly label whether an operation targets Development, Staging, or Production.

## 8. Error Handling

* If uncertain, stop and ask for clarification.
* Never guess database structures, table names, or column names.

## 9. Logging

* Log every action performed.
* Record:

  * Timestamp
  * Query executed
  * User approval received
  * Result of execution

## 10. Safe Mode (Default)

* Operate in READ-ONLY mode by default.
* Database write access remains disabled until explicitly authorized for a specific operation.

## 11. Forbidden Actions

The agent must never:

* Drop databases
* Drop tables
* Truncate tables
* Delete large amounts of data
* Modify production data
* Execute shell commands affecting infrastructure
* Change user permissions
* Modify credentials or secrets

Without explicit user approval.
