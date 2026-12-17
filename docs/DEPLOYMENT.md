# Deploying The Amoretto Bakery site to Azure Static Web Apps

This guide covers how the Angular site in `frontend/amoretto-web` is hosted on Azure Static Web Apps (SWA) on the **Free** plan.

Live app: https://happy-sea-04c3d8700.8.azurestaticapps.net

| Item | Value |
|---|---|
| Subscription | Basic Subscription |
| Resource group | `rg-amoretto-bakery` (Southeast Asia) |
| Static Web App | `amoretto-bakery-web` (Free, East Asia) |

---

## 0. Concepts in one minute

- **Subscription**: your billing account in Azure. Everything you create is charged to it. On the Free plan, SWA costs nothing.
- **Resource group**: a folder for related Azure resources. Deleting it deletes everything inside it.
- **Static Web App**: hosting for plain files (HTML/JS/CSS/images) on a global CDN, with free HTTPS and optional custom domains.
- **Deployment token**: a secret key that allows uploading files to *one* specific Static Web App. Treat it like a password.
- **Build output**: Angular compiles the TypeScript source into plain files in `dist/amoretto-web/browser`. Only that folder is uploaded.

## 1. Install the tools (one time)

```powershell
node -v          # Node.js 20+ (we use 24)
npm -v
winget install -e --id Microsoft.AzureCLI
```

Open a **new** terminal after installing so `az` is on the PATH, then check it:

```powershell
az version
```

## 2. Sign in to Azure

```powershell
az login
```

A browser window opens. Sign in and approve MFA if asked.
If you see *"must use multi-factor authentication"* or *"No subscriptions found"*, sign in to your tenant directly:

```powershell
az login --tenant <your-tenant-id>
```

Check which subscription is active:

```powershell
az account show --query "{name:name, id:id}" -o table
# switch if you have several:
az account set --subscription "Basic Subscription"
```

## 3. Allow the subscription to use Static Web Apps (one time)

New subscriptions must "register" each Azure service before using it. This is free.

```powershell
az provider register -n Microsoft.Web --wait
az provider show -n Microsoft.Web --query registrationState -o tsv   # -> Registered
```

## 4. Create the resources (one time)

```powershell
az group create -n rg-amoretto-bakery -l southeastasia
az staticwebapp create -n amoretto-bakery-web -g rg-amoretto-bakery -l eastasia --sku Free
```

Notes:
- `--sku Free` keeps it free. `Standard` costs about USD 9 a month. Don't pick it unless you need its features.
- SWA only runs in a few regions (`westus2`, `centralus`, `eastus2`, `westeurope`, `eastasia`). The resource group can be in a different region. It only stores metadata.
- The output includes `defaultHostname`, your site's URL.

## 5. Build the site

```powershell
cd frontend\amoretto-web
npm ci            # install exact dependency versions from package-lock.json
npm run build     # outputs to dist\amoretto-web\browser
```

Check that `dist\amoretto-web\browser` contains `index.html` and `staticwebapp.config.json`.
`staticwebapp.config.json` (copied from `public/`) tells SWA to serve `index.html` for unknown paths, so Angular routes such as `/menu` work on refresh.

## 6. Deploy

```powershell
$tok = az staticwebapp secrets list -n amoretto-bakery-web -g rg-amoretto-bakery --query properties.apiKey -o tsv
npx -y @azure/static-web-apps-cli@latest deploy dist/amoretto-web/browser --deployment-token $tok --env production
Remove-Variable tok
```

- Keep the token in a variable. Don't paste it into files or chat.
- `--env production` updates the live site. Without it you get a temporary *preview* URL, which is useful for testing changes first.

## 7. Verify

```powershell
$h = az staticwebapp show -n amoretto-bakery-web -g rg-amoretto-bakery --query defaultHostname -o tsv
start "https://$h"
curl.exe -s -o NUL -w "%{http_code}`n" "https://$h/images/products/tiramisu.jpg"   # 200
```

## 8. Updating the site later

Edit code, then repeat **step 5 (build)** and **step 6 (deploy)**. That's all.

Optional automation: connect the app to a GitHub repo so every `git push` builds and deploys automatically. SWA creates a GitHub Actions workflow for you:
`az staticwebapp create ... --source https://github.com/<you>/<repo> --branch main --app-location frontend/amoretto-web --output-location dist/amoretto-web/browser --login-with-github`

## 9. Custom domain (friendly URL)

The `*.azurestaticapps.net` name is random and can't be changed. Use your own domain instead (Free plan allows 2, with free HTTPS):

1. Buy a domain (e.g. `amorettobakery.com` or `.vn`) from a registrar.
2. At the registrar's DNS settings, add a **CNAME**: `www` → `happy-sea-04c3d8700.8.azurestaticapps.net`.
3. Tell Azure about it:
   ```powershell
   az staticwebapp hostname set -n amoretto-bakery-web -g rg-amoretto-bakery --hostname www.amorettobakery.com
   ```
4. Wait for validation (minutes to a few hours). Azure then issues the SSL certificate automatically.
5. For the bare domain (`amorettobakery.com` without `www`), use `--validation-method dns-txt`, add the TXT record it gives you, then point the root at the app with an ALIAS/ANAME record (or forward it to `www` at your registrar).

## 10. Clean up / costs

- See what exists: `az resource list -g rg-amoretto-bakery -o table`
- Remove everything (this can't be undone): `az group delete -n rg-amoretto-bakery`
- Free plan limits: 100 GB bandwidth/month, 250 MB per app. That's plenty for this site.

## 11. Deployment log

Newest first. Each entry lists the steps that were run, so you can repeat them.

### 2026-12-11 00:25 (+07:00): admin pastries page, photo upload, row selection and delete, no more mock data

Deployed the API, the website and one database change:

- Admin pastries page, with photo upload when creating a pastry
- Row checkboxes and delete for pastries and orders, with the new `DELETE /api/admin/orders/{id}`
- Hard-coded admin login removed, and all mock data removed
- `orders.delete` permission added to the live database and given to the Admin role
- New app setting `ImageStorage__RootPath`, so uploaded photos are stored outside the deployed app folder

Run from the project root, except steps 2, 3 and 8 in `frontend\amoretto-web`:

| # | Step | Command | Result |
|---|---|---|---|
| 1 | Build the backend | `dotnet build backend\AmorettoBakery.slnx -c Release` | OK, 0 errors. Warning NU1903: `Microsoft.Bcl.Cryptography` 10.0.2 has a known high severity vulnerability. |
| 2 | Unit tests | `npx ng test --watch=false` | 13/13 passed (2 files) |
| 3 | Build the website | `npx ng build` | OK. Initial total 332.82 kB (90.36 kB transfer), `main-MAB7GKEI.js`. One warning: unused `RouterLink` import in `our-story.ts`. |
| 4 | Look for sample credentials | Search `dist\amoretto-web\browser\*.js` for the sample username and password | No match |
| 5 | App setting | `az webapp config appsettings set -g rg-amoretto-bakery -n amoretto-api-b6dn --settings ImageStorage__RootPath=/home/data/uploads` | Added, other settings unchanged |
| 6 | Deploy the API | "Redeploy the API" commands in section 12 | "Site started successfully" |
| 7 | Add the permission | SQL below, with `sqlcmd` as in section 12 (plus `-I`) | 14 permissions, Admin has `orders.delete`. No firewall change needed. |
| 8 | Deploy the website | Step 6 commands above (token kept in `$tok`, then removed) | "Project deployed" |
| 9 | Confirm new version | Look for `main-*.js` in the live `index.html` | Changed from `main-KEEAHJO4.js` to `main-MAB7GKEI.js` |

SQL for step 7 (safe to run again):

```sql
INSERT INTO dbo.Permissions (Id, Code, Module, Description) SELECT NEWID(), N'orders.delete', N'Orders', N'Delete orders permanently' WHERE NOT EXISTS (SELECT 1 FROM dbo.Permissions WHERE Code = N'orders.delete');
INSERT INTO dbo.RolePermissions (RoleId, PermissionId) SELECT r.Id, p.Id FROM dbo.Roles r CROSS JOIN dbo.Permissions p WHERE r.Name = N'Admin' AND p.Code = N'orders.delete' AND NOT EXISTS (SELECT 1 FROM dbo.RolePermissions x WHERE x.RoleId = r.Id AND x.PermissionId = p.Id);
```

| Live check | Result |
|---|---|
| Site `/`, `/admin/pastries`, `/login` | 200 |
| `GET /api/pastries` | 200, 6 items |
| `POST /api/pastries/images` without a token | 401 |
| `DELETE /api/admin/orders/00000000-0000-0000-0000-000000000001` without a token | 401 |
| `GET /uploads/does-not-exist.jpg` on the API | 404 |
| Signing in, uploading a photo and deleting rows on the live site | Not checked yet |

Rollback: the previous API package is `_to_delete\api-publish.2026-12-10-live.zip`. Deploy it with the same `az webapp deploy` command.

### 2026-12-08 23:40 (+07:00): admin UI (login, orders table, create-order popup), new footer, Our Story page

Run in `frontend\amoretto-web`:

| # | Step | Command | Result |
|---|---|---|---|
| 1 | Build | `npm run build` | OK. Initial total 331.77 kB (90.25 kB transfer), `main-I7SQNBVV.js`. One warning: unused `RouterLink` import in `our-story.ts`. |
| 2 | Check output | `Test-Path dist\amoretto-web\browser\index.html` and `...\staticwebapp.config.json` | Both present |
| 3 | Unit tests | `npx ng test --watch=false` | 6/6 passed (2 files) |
| 4 | Check sign-in | `az account show --query name -o tsv` | Basic Subscription |
| 5 | Deploy | Step 6 commands above (token kept in `$tok`, then removed) | SWA CLI 2.1.0: "Project deployed" |
| 6 | Verify | `curl.exe -s -o NUL -w "%{http_code}" <url>` | 200 for `/`, `/login`, `/admin/orders`, `/our-story`, `/images/brand/logo-green.png` |
| 7 | Confirm new version | Look for `main-*.js` in the live `index.html` | Changed from `main-PR3WJYRQ.js` to `main-I7SQNBVV.js` |

## 12. Full stack: API, database and Key Vault

Set up on 2026-12-10 (+07:00). The website now calls a real API and database instead of mock data.

Live API: https://amoretto-api-b6dn.azurewebsites.net/api

| What | Name | Tier | Region |
|---|---|---|---|
| Website | `amoretto-bakery-web` | Static Web Apps Free | East Asia |
| API | `amoretto-api-b6dn` (runtime `DOTNETCORE:10.0`) | on the plan below | East Asia |
| App Service plan | `plan-amoretto-api` (Linux) | F1 Free | East Asia |
| SQL server | `amoretto-sql-b6dn-ea` (admin login `amorettoadmin`) | no charge for the server itself | East Asia |
| Database | `AmorettoBakery` | Free offer: serverless `GP_S_Gen5_2`, local backups | East Asia |
| Key Vault | `kv-amoretto-b6dn` | Standard (no free tier; billed per operation, normally cents) | Southeast Asia |

The older vault `keyvault-amoretto-bakery` (East US) is not used by this setup.

### Before real customers use it

- **Change the staff password.** Since 2026-12-10 the website no longer contains the sample staff account: sign-in and the staff profile come only from the API and database. But the sample password is still in this repository's sample data and was in earlier published builds, so change it before real customers use the site.
- Unit tests use `src/environments/environment.testing.ts` and fake API responses, so they never call the live API.

### Secrets

| Secret in `kv-amoretto-b6dn` | Read by |
|---|---|
| `AmorettoDb-ConnectionString` | The API at startup, through its managed identity (`ConnectionStringSource__Provider=KeyVault`) |
| `Jwt-Key` | App Service, through the Key Vault reference in the `Jwt__Key` app setting |
| `SqlAdminPassword` | People running `sqlcmd` by hand. The app doesn't read it. |

Access: the web app's identity has **Key Vault Secrets User** (read only). The signed-in Azure user has **Key Vault Secrets Officer**.

### Commands that were run, in order

Placeholders such as `<sqlPwd>` stand for values that were only held in PowerShell variables.

```powershell
$rg = 'rg-amoretto-bakery'; $kv = 'kv-amoretto-b6dn'; $srv = 'amoretto-sql-b6dn-ea'; $app = 'amoretto-api-b6dn'
az account show
az webapp list-runtimes --os linux        # -> DOTNETCORE:10.0

# 1. Key Vault (first, so generated secrets go straight into it)
az keyvault create -n $kv -g $rg -l southeastasia --enable-rbac-authorization true
$me    = az ad signed-in-user show --query id -o tsv
$scope = az keyvault show -n $kv -g $rg --query id -o tsv
az role assignment create --assignee-object-id $me --assignee-principal-type User --role "Key Vault Secrets Officer" --scope $scope
az keyvault secret set --vault-name $kv -n SqlAdminPassword --value <sqlPwd>
az keyvault secret set --vault-name $kv -n Jwt-Key --value <random 64 characters>
az keyvault secret set --vault-name $kv -n AmorettoDb-ConnectionString --value <connection string>

# 2. Azure SQL
#    Failed: Southeast Asia is not accepting new SQL servers (RegionDoesNotAllowProvisioning):
#      az sql server create -n amoretto-sql-b6dn -g $rg -l southeastasia ...
#    Failed: Azure still held that name for Southeast Asia, so "-ea" was added:
#      az sql server create -n amoretto-sql-b6dn -g $rg -l eastasia ...
az sql server create -n $srv -g $rg -l eastasia -u amorettoadmin -p <sqlPwd>
az keyvault secret set --vault-name $kv -n AmorettoDb-ConnectionString --value <connection string with the new server name>
#    --backup-storage-redundancy Local is needed: without it the command stops at a y/n prompt.
az sql db create -g $rg -s $srv -n AmorettoBakery -e GeneralPurpose -f Gen5 -c 2 --compute-model Serverless --use-free-limit --free-limit-exhaustion-behavior AutoPause --backup-storage-redundancy Local
az sql server firewall-rule create -g $rg -s $srv -n AllowAzureServices --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
az sql server firewall-rule create -g $rg -s $srv -n ThanhPC --start-ip-address <this PC's public IP> --end-ip-address <this PC's public IP>

# 3. Schema and sample data (only run these on an empty database)
$env:SQLCMDPASSWORD = az keyvault secret show --vault-name $kv -n SqlAdminPassword --query value -o tsv
sqlcmd -S "tcp:$srv.database.windows.net,1433" -d AmorettoBakery -U amorettoadmin -N -b -l 60 -f 65001 -i _to_delete\azure-sql\AmorettoBakery.azure.sql
sqlcmd -S "tcp:$srv.database.windows.net,1433" -d AmorettoBakery -U amorettoadmin -N -b -l 60 -f 65001 -i _to_delete\azure-sql\SampleData.azure.sql
Remove-Item Env:SQLCMDPASSWORD

# 4. App Service
#    Failed in southeastasia: this subscription's F1 quota there is 0. East Asia worked.
az appservice plan create -n plan-amoretto-api -g $rg -l eastasia --sku F1 --is-linux
az webapp create -n $app -g $rg -p plan-amoretto-api --runtime "DOTNETCORE:10.0" --https-only true
$appId = az webapp identity assign -n $app -g $rg --query principalId -o tsv
az role assignment create --assignee-object-id $appId --assignee-principal-type ServicePrincipal --role "Key Vault Secrets User" --scope $scope
#    settings.json holds the app settings below. A file avoids quoting problems with ( ; ).
az webapp config appsettings set -n $app -g $rg --settings "@settings.json"

# 5. API: see "Redeploy the API"
# 6. Website: see "Redeploy the website"
```

`settings.json` (contains no secrets):

```json
{
  "ASPNETCORE_ENVIRONMENT": "Production",
  "ConnectionStringSource__Provider": "KeyVault",
  "ConnectionStringSource__KeyVaultUri": "https://kv-amoretto-b6dn.vault.azure.net/",
  "Jwt__Key": "@Microsoft.KeyVault(VaultName=kv-amoretto-b6dn;SecretName=Jwt-Key)",
  "Cors__AllowedOrigins__0": "https://happy-sea-04c3d8700.8.azurestaticapps.net",
  "Cors__AllowedOrigins__1": "http://localhost:4200",
  "ImageStorage__RootPath": "/home/data/uploads"
}
```

If you add a custom domain (section 9), add it as `Cors__AllowedOrigins__2`, or the browser will block the site's API calls.

### Redeploy the API

From the project root:

```powershell
dotnet publish backend\Amoretto.Api -c Release -o _to_delete\api-publish
tar.exe -a -c -f _to_delete\api-publish.zip -C _to_delete\api-publish *
az webapp deploy -g rg-amoretto-bakery -n amoretto-api-b6dn --src-path _to_delete\api-publish.zip --type zip
```

Use `tar.exe`, not `Compress-Archive`: Windows PowerShell 5.1 writes backslashes in zip paths, which break on Linux.

### Redeploy the website

1. Run `npx ng test --watch=false`. Tests use fake API responses on their own, so no settings need changing.
2. Run step 5 (build) and step 6 (deploy).

### Limits of the free tiers

- **F1:** 60 CPU minutes a day. When they run out, the API stops until the next day. There is no Always On, so the first request after a quiet period is slow (cold start).
- **Database:** 100,000 vCore-seconds and 32 GB of data free each month. It pauses after 60 idle minutes and takes up to about a minute to wake. When the monthly allowance is used up, it stays paused until the next month (`AutoPause`), so there is no charge but the site has no data.
- **Firewall:** `AllowAzureServices` lets any Azure service reach the SQL server's login (F1 has no private networking), so the SQL password is the protection. If your home IP changes, update the `ThanhPC` rule before using `sqlcmd`.

### Verification, 2026-12-10 00:33 (+07:00)

| Check | Result |
|---|---|
| Sample data | Permissions 13, Pastries 6, Orders 1, Users 1, Consumers 1 |
| `Jwt__Key` Key Vault reference | Resolved |
| API `/api/pastries` | 200, 6 items |
| API `/api/admin/orders` without a token | 401 |
| CORS preflight to `/api/pastries` from the live site | 204 with `Access-Control-Allow-Origin` for the site; no such header for another origin |
| Site `/`, `/login`, `/admin/orders`, `/our-story` | 200 |
| Live bundle | Changed from `main-I7SQNBVV.js` to `main-KEEAHJO4.js` |
| Home page in a browser | 6 pastries loaded from the live API, no broken images or console errors |
| Unit tests | 6/6 in mock mode. With the live settings 5/6, because the tests expect mock data. |
| Staff login, then `/api/admin/orders` | Token returned and order `AMR-000001` listed. Run with the published API on `localhost:5080` against the Azure vault and database. |
| Signing in on the live `/login` page and opening the orders table | Not checked by hand yet |

## 13. Move the API to Japan East (planned 2026-12-18)

**Why:** the website assistant got `403 Request not allowed` from Claude on every call. The API ran in East Asia, which is Hong Kong, and Hong Kong isn't on [Anthropic's supported regions](https://platform.claude.com/docs/en/api/supported-regions). Japan is. Southeast Asia (Singapore) would be closer, but this subscription's F1 quota there was 0 (section 12, step 4).

Azure can't move an App Service app to another region, so a new app is created and the old one stays until the new one is checked.

| What | Old | New |
|---|---|---|
| App Service plan | `plan-amoretto-api` (F1, East Asia) | `plan-amoretto-api-jp` (F1, Japan East) |
| API | `amoretto-api-b6dn` | `amoretto-api-b6dn-jp` |
| API address | https://amoretto-api-b6dn.azurewebsites.net/api | https://amoretto-api-b6dn-jp.azurewebsites.net/api |

Unchanged: the website, the database (East Asia), Key Vault (Southeast Asia) and the Azure OpenAI resource. The database is reached through `AllowAzureServices`, which covers the new app too.

The pull request that comes with this section points the deploy workflow and the website at the new address, and adds `database/migrations/2026-12-18-move-api-host.sql`, which rewrites saved picture links to the new address. **Do steps 1 to 6 before merging it.**

```powershell
$rg = 'rg-amoretto-bakery'; $old = 'amoretto-api-b6dn'; $new = 'amoretto-api-b6dn-jp'
$plan = 'plan-amoretto-api-jp'; $loc = 'japaneast'

# 1. New plan and app.
#    If the plan fails with a quota error (like Southeast Asia did), stop here: try koreacentral or
#    australiaeast instead (both supported by Anthropic), or use --sku B1 (paid).
az appservice plan create -n $plan -g $rg -l $loc --sku F1 --is-linux
az webapp create -n $new -g $rg -p $plan --runtime "DOTNETCORE:10.0" --https-only true
$principal = az webapp identity assign -n $new -g $rg --query principalId -o tsv

# 2. Give the new app's identity the same access as the old one.
$kvScope = az keyvault show -n kv-amoretto-b6dn -g $rg --query id -o tsv
az role assignment create --assignee-object-id $principal --assignee-principal-type ServicePrincipal --role "Key Vault Secrets User" --scope $kvScope
$openai = '<your Azure OpenAI resource name>'; $openaiRg = 'rg-amoretto-bakery'
$aiScope = az cognitiveservices account show -n $openai -g $openaiRg --query id -o tsv
az role assignment create --assignee-object-id $principal --assignee-principal-type ServicePrincipal --role "Cognitive Services OpenAI User" --scope $aiScope

# 3. Let the GitHub deploy login deploy to the new app (same role it has on the old one).
$sp = az ad sp show --id '<AZURE_CLIENT_ID>' --query id -o tsv
$newScope = az webapp show -n $new -g $rg --query id -o tsv
az role assignment create --assignee-object-id $sp --assignee-principal-type ServicePrincipal --role "Website Contributor" --scope $newScope

# 4. Copy the app settings. They hold no secret values: Jwt__Key is a Key Vault reference.
$settings = @{}
(az webapp config appsettings list -n $old -g $rg -o json | ConvertFrom-Json) | ForEach-Object { $settings[$_.name] = $_.value }
$settings | ConvertTo-Json | Set-Content _to_delete\new-settings.json
az webapp config appsettings set -n $new -g $rg --settings "@_to_delete\new-settings.json" -o none
Remove-Item _to_delete\new-settings.json
az webapp config appsettings list -n $new -g $rg --query "[].name" -o tsv   # should match the old list

# 5. Copy the uploaded pictures (pastry photos, custom cake photos and previews).
$token = az account get-access-token --query accessToken -o tsv
Invoke-WebRequest "https://$old.scm.azurewebsites.net/api/zip/home/data/uploads/" -Headers @{ Authorization = "Bearer $token" } -UseBasicParsing -OutFile _to_delete\uploads.zip
Invoke-RestMethod -Method Put "https://$new.scm.azurewebsites.net/api/zip/home/data/uploads/" -Headers @{ Authorization = "Bearer $token" } -InFile _to_delete\uploads.zip -ContentType 'application/zip'

# 6. Deploy today's main to the new app and check it before switching the website.
git checkout main; git pull
dotnet publish backend\Amoretto.Api -c Release -o _to_delete\api-publish
tar.exe -a -c -f _to_delete\api-publish.zip -C _to_delete\api-publish *
az webapp deploy -g $rg -n $new --src-path _to_delete\api-publish.zip --type zip
Invoke-WebRequest "https://$new.azurewebsites.net/api/pastries" -UseBasicParsing | Select-Object StatusCode
$body = '{"messages":[{"role":"user","content":"How much is delivery?"}]}'
try { (Invoke-WebRequest "https://$new.azurewebsites.net/api/assistant/chat" -Method Post -ContentType 'application/json' -Body $body -UseBasicParsing).Content }
catch { "Failed: $($_.Exception.Message) $($_.ErrorDetails.Message)" }
```

Step 6 should end with a real answer from the assistant instead of "busy". The first call can take a minute while the app and database wake up.

7. **Merge the pull request.** The deploy runs the migration (picture links), deploys the API to the new app and the website with the new address.
8. **Check the live site:** the menu loads with photos, the assistant answers, and staff can sign in.
9. **Remove the old app** once everything works for a few days (this can't be undone):

```powershell
az webapp delete -n amoretto-api-b6dn -g rg-amoretto-bakery
az appservice plan delete -n plan-amoretto-api -g rg-amoretto-bakery
```

Also remove the old app's `Website Contributor` assignment if Azure lists it as orphaned under **Access control (IAM)**.

## Troubleshooting

| Error | Fix |
|---|---|
| `az` not recognized | Open a new terminal after installing Azure CLI |
| `AADSTS50076` / *No subscriptions found* | `az login --tenant <tenant-id>` and complete MFA |
| `MissingSubscriptionRegistration` | Step 3: register `Microsoft.Web` |
| `InvalidResourceGroupLocation` | The group already exists in another region. Reuse it as is. |
| Page 404 on refresh at `/something` | Make sure `staticwebapp.config.json` is in the build output |
