# The Amoretto Bakery

Starter project for The Amoretto Bakery landing page.

```
AmorettoBakery/
├─ database/AmorettoBakery.sql     SQL Server script: creates the database and tables
├─ database/SampleData.sql         permissions, roles, test accounts, menu and a sample order
├─ backend/                        .NET 10 Web API, clean architecture (AmorettoBakery.slnx)
│  ├─ Amoretto.Domain              entities, enums, domain exceptions, repository interfaces (no dependencies)
│  ├─ Amoretto.Application         services, DTOs, validators (FluentValidation), mapping -> Domain
│  ├─ Amoretto.Infrastructure      EF Core DbContext, repositories, JWT, password hashing -> Application, Domain
│  └─ Amoretto.Api                 controllers, RBAC policies, error handling -> Application, Infrastructure
└─ frontend/amoretto-web/          Angular 22 landing page and staff pages (all data from the API)
```

## What you need installed

- SQL Server 2019 or newer (Developer or Express edition is fine) and SSMS or `sqlcmd`
- .NET 10 SDK
- Node.js 22 LTS or newer (the Angular CLI comes with `npm install`)

## 1. Create the database

Run `database/AmorettoBakery.sql`, then `database/SampleData.sql`, in SSMS or from a terminal:

```
sqlcmd -S localhost -E -i database\AmorettoBakery.sql
sqlcmd -S localhost -E -i database\SampleData.sql
```

The script drops and recreates the `AmorettoBakery` database, so it is safe to run again.

Tables and test accounts are explained in `database/README.md`, with a diagram in `database/database-diagram.png`.

- Back office (Users, with RBAC): **nhat.minh** / **Admin@123**
- Buyer (Consumers): **testuser** / **Customer@123**

Change or delete these before going live.

## 2. Run the API

The connection string is in `backend/Amoretto.Api/appsettings.json` (`ConnectionStrings:AmorettoDb`).
It uses Windows authentication against `localhost`. If you use SQL Server Express, change `Server=localhost` to
`Server=localhost\SQLEXPRESS`.

### Where the connection string comes from

`IConnectionStringResolver` (in `Amoretto.Infrastructure/Configuration`) loads it once at startup. The
`ConnectionStringSource` section in `appsettings.json` decides where it comes from:

| `Provider` | Reads from |
|------------|------------|
| `AppSettings` (default, for local development) | `ConnectionStrings:AmorettoDb` |
| `KeyVault` | The Key Vault secret named in `SecretNames:AmorettoDb` (default `AmorettoDb-ConnectionString`) |

To use Azure Key Vault:

1. Store the connection string as a secret:
   `az keyvault secret set --vault-name <vault> --name AmorettoDb-ConnectionString --value "<connection string>"`
2. Give the app's identity read access to secrets. Use the **Key Vault Secrets User** role, or a "Get" access
   policy on older vaults. Locally, your own `az login` account is used.
3. Set `ConnectionStringSource:Provider` to `KeyVault` and `ConnectionStringSource:KeyVaultUri` to
   `https://<vault>.vault.azure.net/`. On Azure, set these as app settings (`ConnectionStringSource__Provider`,
   `ConnectionStringSource__KeyVaultUri`). If the app uses a user-assigned managed identity, also set
   `ManagedIdentityClientId`.

If the secret can't be read, the API stops at startup with a message naming the vault and the secret.

```
cd backend\Amoretto.Api
dotnet run
```

Swagger opens at http://localhost:5080/swagger.

| Method | Endpoint | Who |
|--------|----------|-----|
| GET    | /api/pastries | anyone (filters: `?category=cakes`, `?featured=true`) |
| GET    | /api/pastries/{id} | anyone |
| POST / PUT / DELETE | /api/pastries[/{id}] | staff with `pastries.create` / `pastries.update` / `pastries.delete` |
| POST   | /api/pastries/images | staff with `pastries.create` (multipart field `file`: JPG, PNG or WebP, up to 5 MB; returns `{ url }`) |
| GET    | /api/categories | anyone |
| POST / PUT / DELETE | /api/categories[/{id}] | staff with `categories.manage` |
| POST   | /api/auth/register | anyone (creates a buyer) |
| POST   | /api/auth/login | buyers, with username or email; returns a JWT |
| GET    | /api/auth/me | signed-in buyer |
| POST   | /api/orders | signed-in buyer places an order |
| GET    | /api/orders, /api/orders/{orderCode} | the buyer's own orders |
| POST   | /api/orders/{orderCode}/cancel | the buyer, only while the order is Pending |
| POST   | /api/admin/auth/login | staff; the JWT carries their roles and permissions |
| GET    | /api/admin/auth/me | signed-in staff |
| POST   | /api/admin/orders | `orders.create`: staff enter an order for a customer, e.g. a phone order. The order is linked to the customer with the same phone number, or a guest customer account is created. |
| GET    | /api/admin/orders, /api/admin/orders/{id} | `orders.view` (filters: `?status=`, `?deliveryDate=`, `?page=`) |
| PUT    | /api/admin/orders/{id} | `orders.update`: edit the customer, delivery details, items, status and payment status of an open order. Items already on the order keep the price they were ordered at. Completed and cancelled orders can't be edited, apart from their payment status. |
| PATCH  | /api/admin/orders/{id}/status | `orders.update` (Pending → Confirmed → Baking → Delivering → Completed) |
| PATCH  | /api/admin/orders/{id}/payment-status | `orders.update` |
| POST   | /api/admin/orders/{id}/cancel | `orders.cancel` |
| DELETE | /api/admin/orders/{id} | `orders.delete`: deletes the order and its items permanently |

Each permission code is an authorization policy, so a controller action just says
`[Authorize(Policy = PermissionCodes.OrdersUpdate)]`. Errors come back as ProblemDetails (400, 401, 403, 404, 409).
Order settings (delivery fee, 24 hours' notice for a cake message) are in the `Orders` section of `appsettings.json`.

To call a protected endpoint in Swagger: log in, copy the `token`, click **Authorize** and paste it.
`Amoretto.Api.http` has ready-made requests for Visual Studio.

### Pastry photos

Photos uploaded from the admin page are saved to the folder in `ImageStorage:RootPath` (default `uploads`
next to the API) and served at `/uploads/...`. The API checks that each file really is a JPG, PNG or WebP image
and gives it a random name. On Azure App Service, set `ImageStorage__RootPath` to `/home/data/uploads` so the
photos are kept when the API is redeployed.

The JWT signing key in `appsettings.json` is for local development only. Replace it (for example with
`dotnet user-secrets`) before deploying.

## 3. Run the website

```
cd frontend\amoretto-web
npm install
npm start
```

Open http://localhost:4200.

`npm start` (development) talks to the API at http://localhost:5080, so start the API first. The staff pages are
at http://localhost:4200/login: sign in with **nhat.minh** / **Admin@123** to see and create orders from the database.

All data (menu, categories, staff sign-in and orders) comes from the API. A production build (`npm run build`, what
is deployed to Azure) uses the Azure API set in `src/environments/environment.ts`; `npm start` uses
`environment.development.ts` (http://localhost:5080). Unit tests use `environment.testing.ts` and fake API responses,
so they never call a real API. If the API is still waking up, the menu shows a loading state, then a "Try again"
button if it fails.

Brand: colors come from the logo (forest green `#243d1d`, cream `#f5ebc8`) and are set as CSS variables in
`src/styles.scss`. Headings use Montserrat ExtraBold to match "amoretto", and accents use the Allura script to
match "the". Product photos are in `public/images/products`, and logo files are in `public/images/brand`.

The address, phone, email and opening hours in the footer are placeholders in
`src/app/components/visit/visit.ts`.

Tests: `npm test`. Production build: `npm run build`.
