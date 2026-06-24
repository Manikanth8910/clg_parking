# Database Documentation: Multi-Vertical Parking System

## 1. Overview
The application uses a relational database structure designed to handle multi-tenant data for Colleges, Apartments, and Events within a unified schema. Currently implemented using **SQLite** for development flexibility, it is architected for seamless migration to **PostgreSQL** for production.

### Key Characteristics
-   **Unified Schema**: Single set of tables serves all three verticals (College, Apartment, Event) through superset columns.
-   **Data Integerity**: Foreign key constraints ensure valid relationships between users, vehicles, and parking sessions.
-   **Optimization**: Indexed columns for frequently queried data (e.g., `vehicle_number`).

---

## 2. Table Schema Details

### A. Users Table (`users`)
Stores all account information for end-users, staff, security, and admins.
**Multi-Tenant Strategy**: Columns specific to a vertical are nullable and only populated when relevant.

| Column | Type | Description | Vertical Applicability |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER (PK) | Unique User ID | All |
| `username` | TEXT | Unique username | All |
| `email` | TEXT | Unique email address | All |
| `password` | TEXT | Hashed password (Bcrypt) | All |
| `role` | TEXT | Access Level (`user`, `admin`, `security`) | All |
| `phone_number` | TEXT | Contact number | All |
| `profile_picture` | TEXT | URL to avatar image | All |
| `google_id` | TEXT | OAuth ID | All |
| **College Specific** | | | |
| `member_id` | TEXT | Roll No / Employee ID | College |
| `department` | TEXT | Dept Name (e.g., CSE) | College |
| `user_type` | TEXT | `regular` (Student) or `staff` | College |
| **Apartment Specific** | | | |
| `flat_number` | TEXT | Unit Number (e.g., A-101) | Apartment |
| `block_number` | TEXT | Building/Block Name | Apartment |
| `resident_type` | TEXT | `owner`, `tenant`, or `visitor` | Apartment |
| **Event Specific** | | | |
| `ticket_id` | TEXT | Unique Event Ticket ID | Event |
| `event_pass_type` | TEXT | `VIP`, `General`, `Staff` | Event |
| `access_level` | TEXT | Zone access level | Event |

### B. Vehicles Table (`vehicles`)
Stores registered vehicle information linking to an owner (`user`).

| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER (PK) | Unique Vehicle ID |
| `vehicle_number` | TEXT | License Plate (Unique) |
| `vehicle_type` | TEXT | `car` or `bike` |
| `is_ev` | BOOLEAN | Electric Vehicle Flag |
| `owner_name` | TEXT | Name of owner |
| `email` | TEXT | Link to User Email |
| `flat_number_ref` | TEXT | **[Apartment]** Linked Flat |
| `block_number_ref`| TEXT | **[Apartment]** Linked Block |
| `member_id` | TEXT | **[College]** Linked Roll No |



### D. Parking Sessions Table (`parking_sessions`)
Tracks active and historical parking usage.

| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER (PK) | Session ID |
| `vehicle_id` | INTEGER (FK) | References `vehicles(id)` |
| `entry_time` | DATETIME | Check-in timestamp |
| `exit_time` | DATETIME | Check-out timestamp |
| `fee` | DECIMAL | Calculated parking fee |
| `status` | TEXT | `active` or `completed` |



### F. Violation Logs Table (`violation_logs`)
Audit trail for security reported incidents.

| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER (PK) | Log ID |
| `vehicle_number` | TEXT | Offending Vehicle Plate |
| `issue_type` | TEXT | Type of violation (e.g., "Wrong Slot") |
| `status` | TEXT | Notification Status (`sent`) |
| `security_user_id`| INTEGER | ID of reporting security guard |

---

## 3. Entity Relationships (ERD Description)

1.  **User -> Vehicles**: One-to-Many.
    *   A user can register multiple vehicles (default limit: 2).
    *   Linked via `email` (User Email = Vehicle Email).
3.  **Vehicle -> Parking Session**: One-to-Many.
    *   A vehicle can have many historical sessions, but only one `active` session.
    *   Linked via `vehicle_id`.


---

## 4. Production Migration Guide (To PostgreSQL)
To migrate this schema to a production PostgreSQL database:

1.  **Data Types**:
    *   `INTEGER PRIMARY KEY AUTOINCREMENT` -> `SERIAL PRIMARY KEY`
    *   `DATETIME` -> `TIMESTAMP WITH TIME ZONE`
    *   `TEXT` -> `VARCHAR(255)` (Optional optimization)
2.  **Booleans**:
    *   SQLite stores `BOOLEAN` as 0/1 integers. PostgreSQL has a native `BOOLEAN` type.
3.  **JSON Types**:
    *   Columns like `visit_details` in `visitors` can use PostgreSQL's native `JSONB` type for better performance.
