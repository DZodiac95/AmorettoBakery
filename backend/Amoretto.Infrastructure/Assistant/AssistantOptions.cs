namespace Amoretto.Infrastructure.Assistant;

public class AssistantOptions
{
    public const string SectionName = "Assistant";

    /// <summary>Claude model that answers customers.</summary>
    public string Model { get; set; } = "claude-haiku-5-5";

    /// <summary>Longest reply, in tokens.</summary>
    public int MaxTokens { get; set; } = 1024;

    /// <summary>Most tool rounds (menu lookups) per question, so a reply can't loop.</summary>
    public int MaxToolRounds { get; set; } = 3;

    /// <summary>
    /// The Claude API key for local development (user secrets or the Assistant__ApiKey environment variable).
    /// Never put a real key in appsettings.json. When ConnectionStringSource:Provider is KeyVault, the key
    /// is read from Key Vault instead, using KeyVaultSecretName.
    /// </summary>
    public string? ApiKey { get; set; }

    public string KeyVaultSecretName { get; set; } = "AnthropicApiKey";
}
