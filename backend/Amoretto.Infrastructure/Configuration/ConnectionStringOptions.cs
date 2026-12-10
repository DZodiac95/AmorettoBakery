namespace Amoretto.Infrastructure.Configuration;

public enum ConnectionStringProvider
{
    AppSettings,
    KeyVault,
}

public class ConnectionStringOptions
{
    public const string SectionName = "ConnectionStringSource";

    public ConnectionStringProvider Provider { get; set; } = ConnectionStringProvider.AppSettings;

    public string? KeyVaultUri { get; set; }

    public string? ManagedIdentityClientId { get; set; }

    public Dictionary<string, string> SecretNames { get; set; } = new(StringComparer.OrdinalIgnoreCase);
}
