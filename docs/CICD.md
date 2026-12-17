# CI/CD with GitHub Actions

Two workflows live in `.github/workflows`:

| Workflow | Runs when | What it does |
|---|---|---|
| `ci.yml` (**CI**) | Every pull request into `main`, or by hand | Builds the backend in Release, fails if any NuGet package has a known vulnerability, runs the frontend unit tests and makes a production build of the site. |
| `deploy.yml` (**Deploy to Azure**) | Every push to `main` (so, every merged pull request), or by hand from the Actions tab | Runs CI first. If it passes, runs the database migration scripts, then deploys the API to App Service `amoretto-api-b6dn-jp`, then the website to Static Web Apps `amoretto-bakery-web`, checking that each one responds. |

All three jobs use the GitHub environment **production**. Add yourself as a required reviewer on it (step 4) if you want every deploy to wait for your click.

The pipeline updates the database schema with the scripts in `database/migrations` (see [Database migrations](#database-migrations)). It doesn't change the App Service settings.

## One-time setup

GitHub signs in to Azure with **OpenID Connect**: no Azure password or long-lived key is stored in GitHub. You need an app registration in Microsoft Entra ID that trusts this repository's `production` environment, with rights to deploy to the web app only.

Run these in PowerShell, signed in with `az login`:

```powershell
$rg = 'rg-amoretto-bakery'; $app = 'amoretto-api-b6dn-jp'; $repo = 'DZodiac95/AmorettoBakery'
$sub = az account show --query id -o tsv
$tenant = az account show --query tenantId -o tsv

# 1. App registration and service principal for GitHub Actions
$appId = az ad app create --display-name 'github-amoretto-deploy' --query appId -o tsv
$appObjectId = az ad app show --id $appId --query id -o tsv
$spId = az ad sp create --id $appId --query id -o tsv

# 2. Trust GitHub Actions jobs that run in this repo's "production" environment
@"
{
  "name": "github-production",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:$($repo):environment:production",
  "audiences": ["api://AzureADTokenExchange"]
}
"@ | Set-Content credential.json
az ad app federated-credential create --id $appObjectId --parameters credential.json
Remove-Item credential.json

# 3. Allow it to deploy to the API web app only
$scope = az webapp show -g $rg -n $app --query id -o tsv
az role assignment create --assignee-object-id $spId --assignee-principal-type ServicePrincipal --role 'Website Contributor' --scope $scope

# 3b. Allow it to add and remove firewall rules on the SQL server, and nothing else (for the database migrations)
$sqlScope = az sql server show -g $rg -n amoretto-sql-b6dn-ea --query id -o tsv
@"
{
  "Name": "Amoretto SQL Firewall Editor",
  "Description": "Add and remove firewall rules on the Amoretto SQL server.",
  "Actions": ["Microsoft.Sql/servers/read", "Microsoft.Sql/servers/firewallRules/*"],
  "AssignableScopes": ["$sqlScope"]
}
"@ | Set-Content firewall-role.json
az role definition create --role-definition firewall-role.json
Remove-Item firewall-role.json
az role assignment create --assignee-object-id $spId --assignee-principal-type ServicePrincipal --role 'Amoretto SQL Firewall Editor' --scope $sqlScope

# Values for the GitHub secrets below (these three are identifiers, not passwords)
"AZURE_CLIENT_ID=$appId"; "AZURE_TENANT_ID=$tenant"; "AZURE_SUBSCRIPTION_ID=$sub"
```

4. In GitHub, open the repository's **Settings → Environments → New environment** and name it `production`.
   Optional: tick **Required reviewers** and add yourself, so every deploy waits for your approval.
   Optional: under **Deployment branches**, choose **Selected branches** and add `main`.

5. In **Settings → Secrets and variables → Actions**, add these repository secrets (or environment secrets on `production`):

   | Secret | Value |
   |---|---|
   | `AZURE_CLIENT_ID` | `appId` from step 1 |
   | `AZURE_TENANT_ID` | from the output above |
   | `AZURE_SUBSCRIPTION_ID` | from the output above |
   | `AZURE_STATIC_WEB_APPS_API_TOKEN` | the Static Web App's deployment token (see below) |
   | `AZURE_SQL_USER` | the SQL login the migrations run as: `amorettoadmin` |
   | `AZURE_SQL_PASSWORD` | that login's password, from Key Vault `kv-amoretto-b6dn` (see below) |

   Get the deployment token without printing it on screen:

   ```powershell
   az staticwebapp secrets list -n amoretto-bakery-web -g rg-amoretto-bakery --query properties.apiKey -o tsv | Set-Clipboard
   ```

   Paste it into the secret, then clear the clipboard.

   Copy the SQL password the same way:

   ```powershell
   az keyvault secret show --vault-name kv-amoretto-b6dn -n SqlAdminPassword --query value -o tsv | Set-Clipboard
   ```

   GitHub's runners are **not** covered by the SQL server's **Allow Azure services** rule. So the migration job signs in to Azure, adds a firewall rule for its own IP address (named `github-<run id>-<attempt>`), and deletes it again when the job ends, even if the job fails. This needs the **Amoretto SQL Firewall Editor** role from step 3b, which can only read the server and change its firewall rules. (The built-in **SQL Server Contributor** role also works, but it could delete databases too.) If a run is cancelled mid-way and leaves a `github-...` rule behind, delete it in the portal under the SQL server's **Networking** page.

6. Optional, recommended: in **Settings → Branches**, add a rule for `main` that requires the **Backend build** and **Frontend tests and build** checks to pass before merging.

## Running a deploy

- **Automatic:** merge a pull request into `main`.
- **By hand:** **Actions → Deploy to Azure → Run workflow** on `main`.

The run page shows each step. If the API check times out, the free database is probably still waking up (it can take about a minute); run the workflow again.

## Database migrations

Schema changes go in `database/migrations` as `.sql` files named `YYYY-MM-DD-what-it-does.sql`, for example `2026-12-13-custom-orders.sql`.

- Every deploy runs **all** of them, in name order, before the new API goes live. So the database is always ready for the code that needs it.
- Because they run every time, each script must be safe to run again: check before changing anything (`IF COL_LENGTH(...) IS NULL`, `IF OBJECT_ID(...) IS NULL`, `IF NOT EXISTS (...)`).
- Also update `database/AmorettoBakery.sql`, so a new database gets the same schema.
- If a script fails, the run stops there and the API and website are not deployed. Fix the script in a new pull request.
- The scripts run with `sqlcmd`, so `GO` lines work. They also work in the Azure portal's Query editor if you write them as one batch without `GO`.

## Rolling back

Revert the pull request on GitHub and merge the revert. The pipeline deploys the previous version. Database changes are not undone: the migrations only add things, and the older code ignores new columns.

## Good to know

- The free App Service plan (F1) restarts the API on each deploy, so it's unavailable for a short time.
- `ImageStorage__RootPath=/home/data/uploads` keeps uploaded pastry photos outside the deployed folder, so deploys don't delete them.
- Workflow files can only be changed through pull requests, like any other code.
