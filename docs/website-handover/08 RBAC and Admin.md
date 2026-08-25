# Eureka AI RBAC and Administration

| Role | Main access |
| --- | --- |
| Owner | Users, roles, team analytics, audit, backups and system management |
| Admin | Permitted user and operational administration |
| Member | Personal workspace, own History, tools and personal analytics |

## Rules

- Owner identity comes from trusted backend configuration.
- Client-supplied role values never grant permission.
- Member UI must not show Owner/Admin actions.
- Sensitive endpoints enforce authorization independently of UI visibility.
- Team analytics may load only when the account has user-read permission.
- Conversation and message queries remain isolated by authenticated owner.
