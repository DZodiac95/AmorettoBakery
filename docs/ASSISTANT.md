# Website AI assistant

The chat bubble on the public pages answers questions about the menu, prices, ordering, delivery and custom cakes. It runs on **Claude Haiku 5.5** through the Claude API.

## How it works

1. The website sends the visible chat to `POST /api/assistant/chat`. The browser never sees the Claude API key.
2. The API (`ClaudeAssistantService`) calls Claude with the bakery's instructions and two tools:
   - `get_menu` returns the pastries that can be ordered today, from the database.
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

## Cost

Claude Haiku 5.5 costs $0.10 per million input tokens and $0.50 per million output tokens. A typical answer, with the menu lookup, is a few thousand tokens: well under 1 US cent. Set a monthly spend limit in the Claude Console under **Limits**.
