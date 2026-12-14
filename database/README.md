# Database: The Amoretto Bakery

`AmorettoBakery.sql` creates the whole database on SQL Server 2019 or newer. It drops and recreates the database each time, so it is safe to run again (and wipes any data).

```
sqlcmd -S localhost -E -C -i AmorettoBakery.sql
sqlcmd -S localhost -E -C -i SampleData.sql
```

## Two kinds of accounts

| Table | Who | How access works |
|---|---|---|
| **Consumers** | Buyers who sign up on the website and place orders | No roles. A signed-in consumer can only see and manage their own orders. |
| **Users** | Back-office staff who manage pastries, orders and accounts | Role-based access control (RBAC): Users → UserRoles → Roles → RolePermissions → Permissions |

Both tables have the same account fields, including a unique `Username` (3 to 50 characters, no spaces) and an optional `Email` that must be unique when given. Consumers must have a phone number. Passwords are stored as hashes only. The same username or email may exist in both tables, because they are separate logins.

All IDs are `uniqueidentifier` (GUID). The database does not generate them: the API creates them, and SampleData.sql uses `NEWID()`.

## RBAC

The API checks **permission codes**, not role names, e.g. `[Authorize(Policy = "pastries.create")]`. You can then add new roles in the admin screen without changing code.

| Role | Permissions |
|---|---|
| Admin | All 12 |
| Manager | pastries.\*, categories.manage, orders.\*, consumers.view |
| Staff | pastries.view, orders.view, orders.create, orders.update |

All permissions: `pastries.view`, `pastries.create`, `pastries.update`, `pastries.delete`, `categories.manage`, `orders.view`, `orders.create`, `orders.update`, `orders.cancel`, `consumers.view`, `consumers.manage`, `users.manage`, `roles.manage`.

A user's permissions:

```sql
SELECT DISTINCT p.Code
FROM dbo.UserRoles ur
JOIN dbo.RolePermissions rp ON rp.RoleId = ur.RoleId
JOIN dbo.Permissions p      ON p.Id = rp.PermissionId
WHERE ur.UserId = @userId;
```

## Orders

- **Orders** has one row per order, linked to the consumer who placed it. It stores a copy of the delivery details (recipient, phone, address, district, date and time slot), so editing a profile later doesn't change past orders.
- **OrderItems** has one row per pastry in the order. It also stores the pastry name and price at order time, so price changes don't alter old orders. `CakeMessage` holds the writing for a birthday cake.
- `TotalAmount` = Subtotal + DeliveryFee − DiscountAmount, and `LineTotal` = UnitPrice × Quantity. SQL Server calculates both.
- Status: Pending → Confirmed → Baking → Delivering → Completed, or Cancelled at any point.
- Payment method: Cash, BankTransfer. Payment status: Unpaid, Paid, Refunded.
- `HandledByUserId` records which staff member processed the order. `CreatedByUserId` and `UpdatedByUserId` on Pastries record who changed the menu.

- **Custom cakes** are orders with `IsCustom = 1`. The customer describes the cake in `CustomRequest`, can add a photo of the cake they have in mind (`CustomRequestImageUrl`, optional) and picks the date they need it. Staff then set the final `DeliveryDate`, describe the look in `CustomDesign` (with an optional photo in `CustomImageUrl`) and set `CustomPrice`, which becomes the order's subtotal. Custom orders have no OrderItems. The API won't confirm a custom order until it has a price.

To add custom orders to an existing database, run `migrations/2026-12-13-custom-orders.sql`, then `migrations/2026-12-14-custom-request-image.sql`. The deploy pipeline runs every script in `migrations` on each deploy, and they are safe to run again.

The 24-hour notice for birthday cakes is a business rule for the API to check, not a database constraint.

## Diagram

```mermaid
erDiagram
    Users ||--o{ UserRoles : has
    Roles ||--o{ UserRoles : "assigned to"
    Roles ||--o{ RolePermissions : grants
    Permissions ||--o{ RolePermissions : "granted by"
    Consumers ||--o{ Orders : places
    Orders ||--|{ OrderItems : contains
    Pastries ||--o{ OrderItems : "ordered as"
    Categories ||--o{ Pastries : groups
    Users |o--o{ Orders : handles
    Users |o--o{ Pastries : "creates / updates"

    Users {
        guid Id PK
        nvarchar Username UK
        nvarchar FullName
        nvarchar Email UK
        nvarchar PhoneNumber
        nvarchar PasswordHash
        bit IsActive
        datetime2 LastLoginAt
    }
    Consumers {
        guid Id PK
        nvarchar Username UK
        nvarchar FullName
        nvarchar Email UK
        nvarchar PhoneNumber
        nvarchar PasswordHash
        bit IsActive
        datetime2 LastLoginAt
    }
    Roles {
        guid Id PK
        nvarchar Name UK
        nvarchar Description
        bit IsSystem
    }
    Permissions {
        guid Id PK
        nvarchar Code UK
        nvarchar Module
        nvarchar Description
    }
    UserRoles {
        guid UserId PK, FK
        guid RoleId PK, FK
    }
    RolePermissions {
        guid RoleId PK, FK
        guid PermissionId PK, FK
    }
    Categories {
        guid Id PK
        nvarchar Name
        nvarchar Slug UK
    }
    Pastries {
        guid Id PK
        guid CategoryId FK
        nvarchar Name
        decimal Price
        bit IsAvailable
        guid CreatedByUserId FK
        guid UpdatedByUserId FK
    }
    Orders {
        guid Id PK
        nvarchar OrderCode UK
        guid ConsumerId FK
        nvarchar Status
        nvarchar DeliveryAddress
        date DeliveryDate
        decimal Subtotal
        decimal DeliveryFee
        decimal DiscountAmount
        decimal TotalAmount "computed"
        nvarchar PaymentMethod
        nvarchar PaymentStatus
        guid HandledByUserId FK
    }
    OrderItems {
        guid Id PK
        guid OrderId FK
        guid PastryId FK
        nvarchar PastryName
        decimal UnitPrice
        int Quantity
        decimal LineTotal "computed"
        nvarchar CakeMessage
    }
```

## Test accounts (local only, change before going live)

| Table | Username | Password |
|---|---|---|
| Users (Admin role) | nhat.minh | Admin@123 |
| Consumers | testuser | Customer@123 |
