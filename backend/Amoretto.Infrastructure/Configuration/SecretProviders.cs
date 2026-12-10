using Azure.Identity;
using Azure.Security.KeyVault.Secrets;

namespace Amoretto.Infrastructure.Configuration;

public interface ISecretProvider
{
    string GetSecret(string secretName);
}

public sealed class KeyVaultSecretProvider : ISecretProvider
{
    private readonly SecretClient _client;

    public KeyVaultSecretProvider(Uri vaultUri, string? managedIdentityClientId)
    {
        var credential = new DefaultAzureCredential(new DefaultAzureCredentialOptions
        {
            ManagedIdentityClientId = string.IsNullOrWhiteSpace(managedIdentityClientId) ? null : managedIdentityClientId,
        });
        _client = new SecretClient(vaultUri, credential);
    }

    public string GetSecret(string secretName) => _client.GetSecret(secretName).Value.Value;
}
