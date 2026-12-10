using System.Collections.Concurrent;
using Amoretto.Application.Abstractions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Amoretto.Infrastructure.Configuration;

public sealed class ConnectionStringResolver : IConnectionStringResolver
{
    private readonly IConfiguration _configuration;
    private readonly ConnectionStringOptions _options;
    private readonly Lazy<ISecretProvider> _secrets;
    private readonly ILogger<ConnectionStringResolver> _logger;
    private readonly ConcurrentDictionary<string, Lazy<string>> _cache = new(StringComparer.OrdinalIgnoreCase);

    public ConnectionStringResolver(
        IConfiguration configuration,
        IOptions<ConnectionStringOptions> options,
        ILogger<ConnectionStringResolver> logger,
        ISecretProvider? secretProvider = null)
    {
        _configuration = configuration;
        _options = options.Value;
        _logger = logger;
        _secrets = new Lazy<ISecretProvider>(() => secretProvider ?? CreateKeyVaultProvider());
    }

    public string Resolve(string name) =>
        _cache.GetOrAdd(name, key => new Lazy<string>(() => Load(key))).Value;

    private string Load(string name) => _options.Provider switch
    {
        ConnectionStringProvider.KeyVault => FromKeyVault(name),
        _ => FromAppSettings(name),
    };

    private string FromAppSettings(string name)
    {
        var value = _configuration.GetConnectionString(name);
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new InvalidOperationException(
                $"Connection string '{name}' is missing. Add it under ConnectionStrings:{name} in appsettings.json.");
        }

        _logger.LogInformation("Connection string {Name} loaded from appsettings", name);
        return value;
    }

    private string FromKeyVault(string name)
    {
        var secretName = _options.SecretNames.TryGetValue(name, out var mapped) && !string.IsNullOrWhiteSpace(mapped)
            ? mapped
            : name;

        string value;
        try
        {
            value = _secrets.Value.GetSecret(secretName);
        }
        catch (Exception ex) when (ex is not InvalidOperationException)
        {
            throw new InvalidOperationException(
                $"Could not read secret '{secretName}' for connection string '{name}' from Key Vault {_options.KeyVaultUri}. " +
                "Check the vault URI, the secret name, and that this app's identity can read secrets.", ex);
        }

        if (string.IsNullOrWhiteSpace(value))
        {
            throw new InvalidOperationException($"Secret '{secretName}' in Key Vault {_options.KeyVaultUri} is empty.");
        }

        _logger.LogInformation("Connection string {Name} loaded from Key Vault secret {Secret}", name, secretName);
        return value;
    }

    private ISecretProvider CreateKeyVaultProvider()
    {
        if (!Uri.TryCreate(_options.KeyVaultUri, UriKind.Absolute, out var vaultUri))
        {
            throw new InvalidOperationException(
                $"{ConnectionStringOptions.SectionName}:KeyVaultUri must be set to your vault URL, e.g. https://my-vault.vault.azure.net/, when Provider is KeyVault.");
        }

        return new KeyVaultSecretProvider(vaultUri, _options.ManagedIdentityClientId);
    }
}
