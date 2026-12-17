# Website AI assistant

The chat bubble on the public pages answers questions about the menu, prices, ordering, delivery and custom cakes. It runs on **Claude Haiku 5.5** through the Claude API.

## How it works

1. The website sends the visible chat to `POST /api/assistant/chat`. The browser never sees the Claude API key.
2. The API (`ClaudeAssistantService`) calls Claude with the bakery's instructions and two tools:
   - `get_menu` returns the pastries that can be ordered today, from the database.
   - `draw_cake_preview` draws a custom cake the customer describes (see Cake previews below). Only offered when an image model is set up.
   - `prepare_order` checks an order Claude put together (items, recipient, phone, address, date, time, payment) with the same rules as the Order page and prices it. It saves nothing.
3. Claude answers in the customer's language (Vietnamese or English).

## Ordering in the chat

When a customer wants to order from the menu, the assistant asks for the missing details and then calls `prepare_order`. The reply carries the checked order (`orderDraft`), and the chat shows it as a summary card with a **Place order** button.

- The order is only placed when the customer presses **Place order**. The button calls the same endpoint as the Order page (`POST /api/orders`, or `/api/orders/guest` for guests), with the same checks and rate limit. Claude itself can never save an order.
- If a detail is wrong, the customer tells the assistant, which prepares a new summary. Only the newest summary has a button.
- After placing, the card shows the order code and a link to My orders. Staff confirm by phone as usual.
- Custom cakes, changes and cancellations still go through the Order and My orders pages or Zalo.

Limits: 20 messages per device every 10 minutes, at most 20 messages per chat and 1,000 characters per message, replies up to 1,024 tokens, and up to 4 tool calls per question.

## Settings (`Assistant` section)

| Setting | Default | Meaning |
|---|---|---|
| `Model` | `claude-haiku-5-5` | Claude model that answers |
| `MaxTokens` | `1024` | Longest reply |
| `MaxToolRounds` | `4` | Most tool calls (menu lookups and order checks) per question |
| `KeyVaultSecretName` | `AnthropicApiKey` | Key Vault secret that holds the Claude API key |
| `ApiKey` | (empty) | Local development only, see below |

## Where the API key comes from

- **Azure:** when `ConnectionStringSource__Provider` is `KeyVault` (as in production), the API reads the secret named in `Assistant:KeyVaultSecretName` from `kv-amoretto-b6dn`, using the same managed identity as the database connection string. If your secret has another name, set the App Service setting `Assistant__KeyVaultSecretName` to it.
- **Local:** put a key in user secrets or an environment variable, never in `appsettings.json`:

  ```powershell
  cd backend/Amoretto.Api
  dotnet user-secrets init   # once
  dotnet user-secrets set "Assistant:ApiKey" "<your key>"
  ```

  The `ANTHROPIC_API_KEY` environment variable also works.

If no key is found, the API still starts. The chat then answers "The assistant isn't available right now" (HTTP 503), and the log says why.

## Cake previews (AI pictures)

When a customer describes a custom cake, the assistant can draw a preview with an Azure OpenAI image model (`gpt-image`). It uses the `draw_cake_preview` tool:

1. Claude asks for anything important that's missing (size, flavour, colours, decorations, writing), then writes a detailed English description for the image model and a short summary in the customer's language.
2. The API (`AzureOpenAiCakeImageGenerator`) asks the image model for one 1024×1024 JPEG and saves it with the custom cake photos (`uploads/custom-requests/`).
3. The chat shows the picture with **Use this for my custom cake**. That opens the Order page's custom cake form with the summary and the picture filled in, so staff see it as the request photo.

Limits, because each picture costs money: one picture per message, 3 per device per hour and 50 for the whole site per day (both settings below). The counts are kept in memory, so they reset when the API restarts. Pictures of real people, characters or brand logos are refused; customers can upload their own photo instead.

When `CakeImages:Endpoint` is empty, the tool is turned off and the assistant says it can't draw.

### Settings (`CakeImages` section)

| Setting | Default | Meaning |
|---|---|---|
| `Endpoint` | (empty, off) | Your Azure OpenAI resource, for example `https://amoretto-openai.openai.azure.com/` |
| `Deployment` | `gpt-image-2` | The image model's deployment name |
| `Quality` | `medium` | `low`, `medium` or `high`. Higher costs more per picture |
| `Size` | `1024x1024` | Picture size |
| `PerDevicePerHour` | `3` | Most pictures per device per hour |
| `PerDay` | `50` | Most pictures for the whole site per day |
| `ApiKey` | (empty) | Local development only. In Azure the API signs in with its managed identity |

### Set it up in Azure (once)

1. Create an Azure OpenAI resource in a region that offers the image model (see the [region list](https://learn.microsoft.com/azure/foundry/openai/how-to/dall-e)), and deploy `gpt-image-2` in [Microsoft Foundry](https://ai.azure.com). Keep the deployment name `gpt-image-2`, or set `CakeImages__Deployment` to yours.
2. Let the API's managed identity call it, then turn the feature on:

```powershell
$rg = "rg-amoretto-bakery"
$app = "amoretto-api-b6dn-jp"
$openai = "<your Azure OpenAI resource name>"

$principal = az webapp identity show -n $app -g $rg --query principalId -o tsv
$scope = az cognitiveservices account show -n $openai -g $rg --query id -o tsv
az role assignment create --assignee-object-id $principal --assignee-principal-type ServicePrincipal --role "Cognitive Services OpenAI User" --scope $scope

$endpoint = az cognitiveservices account show -n $openai -g $rg --query properties.endpoint -o tsv
az webapp config appsettings set -n $app -g $rg --settings CakeImages__Endpoint=$endpoint
```

The role can take a few minutes to start working. If the resource is in another resource group, change `-g` on the two `cognitiveservices` lines.

To try it locally, use your own key in user secrets, never in appsettings.json:

```powershell
cd backend/Amoretto.Api
dotnet user-secrets set "CakeImages:Endpoint" "https://<resource>.openai.azure.com/"
dotnet user-secrets set "CakeImages:ApiKey" "<key>"
```

## Cost

Claude Haiku 5.5 costs $0.10 per million input tokens and $0.50 per million output tokens. A typical answer, with the menu lookup, is a few thousand tokens: well under 1 US cent. Set a monthly spend limit in the Claude Console under **Limits**.

Each cake picture is billed by Azure for the image model and costs much more than a chat answer: see the [Azure OpenAI pricing page](https://azure.microsoft.com/pricing/details/azure-openai/) for the current price per picture at your `Quality`. With the default limits, the site makes at most 50 pictures a day. Set a budget alert on the Azure OpenAI resource under **Cost Management → Budgets**.
