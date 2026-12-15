using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Amoretto.Application.Assistant;
using Amoretto.Infrastructure.Configuration;
using Azure.Core;
using Azure.Identity;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Amoretto.Infrastructure.Assistant;

/// <summary>Draws cake previews with an Azure OpenAI image model (gpt-image).</summary>
public sealed class AzureOpenAiCakeImageGenerator : ICakeImageGenerator
{
    private static readonly string[] Scopes = ["https://cognitiveservices.azure.com/.default"];

    private readonly HttpClient _http;
    private readonly CakeImageOptions _options;
    private readonly TokenCredential? _credential;
    private readonly ILogger<AzureOpenAiCakeImageGenerator> _logger;

    public AzureOpenAiCakeImageGenerator(
        HttpClient http,
        IOptions<CakeImageOptions> options,
        IOptions<ConnectionStringOptions> identity,
        ILogger<AzureOpenAiCakeImageGenerator> logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
        if (IsEnabled && string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            var clientId = identity.Value.ManagedIdentityClientId;
            _credential = new DefaultAzureCredential(new DefaultAzureCredentialOptions
            {
                ManagedIdentityClientId = string.IsNullOrWhiteSpace(clientId) ? null : clientId,
            });
        }
    }

    public bool IsEnabled => Uri.TryCreate(_options.Endpoint, UriKind.Absolute, out _);

    public async Task<byte[]> GenerateAsync(string prompt, CancellationToken ct = default)
    {
        if (!IsEnabled) throw new InvalidOperationException("No image model is set up.");

        var url = new Uri(new Uri(_options.Endpoint!.TrimEnd('/') + "/"), _options.Path);
        using var request = new HttpRequestMessage(HttpMethod.Post, url)
        {
            // Sent as a plain string so the request has a Content-Length instead of being chunked.
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                model = _options.Deployment,
                prompt,
                size = _options.Size,
                quality = _options.Quality,
                n = 1,
                output_format = "jpeg",
                output_compression = 85,
            }), System.Text.Encoding.UTF8, "application/json"),
        };
        if (_credential is not null)
        {
            var token = await _credential.GetTokenAsync(new TokenRequestContext(Scopes), ct);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        }
        else
        {
            request.Headers.Add("api-key", _options.ApiKey);
        }

        using var response = await _http.SendAsync(request, ct);
        var body = await response.Content.ReadAsStringAsync(ct);
        if (!response.IsSuccessStatusCode)
        {
            if (response.StatusCode == HttpStatusCode.BadRequest &&
                (body.Contains("content_policy", StringComparison.OrdinalIgnoreCase) ||
                 body.Contains("content_filter", StringComparison.OrdinalIgnoreCase) ||
                 body.Contains("moderation", StringComparison.OrdinalIgnoreCase)))
                throw new CakeImageRejectedException("The image model's safety rules blocked this picture.");

            _logger.LogError("Image model returned {Status}: {Body}", (int)response.StatusCode, Truncate(body));
            throw new HttpRequestException($"Image model returned {(int)response.StatusCode}.", null, response.StatusCode);
        }

        using var json = JsonDocument.Parse(body);
        var b64 = json.RootElement.GetProperty("data")[0].GetProperty("b64_json").GetString();
        if (string.IsNullOrEmpty(b64)) throw new HttpRequestException("The image model returned no picture.");
        return Convert.FromBase64String(b64);
    }

    private static string Truncate(string s) => s.Length <= 500 ? s : s[..500];
}

/// <summary>Counts pictures in memory: per device per hour, and for the whole site per day.</summary>
public sealed class CakeImageQuota(IMemoryCache cache, IOptions<CakeImageOptions> options) : ICakeImageQuota
{
    private readonly object _gate = new();

    public bool TryTake(string clientKey, out string? reason)
    {
        var settings = options.Value;
        var now = DateTimeOffset.UtcNow;
        var deviceKey = $"cake-images:device:{clientKey}:{now:yyyyMMddHH}";
        var dayKey = $"cake-images:day:{now:yyyyMMdd}";
        lock (_gate)
        {
            var device = cache.Get<int>(deviceKey);
            var day = cache.Get<int>(dayKey);
            if (day >= settings.PerDay)
            {
                reason = "The bakery's picture limit for today has been reached. Try again tomorrow.";
                return false;
            }
            if (device >= settings.PerDevicePerHour)
            {
                reason = $"This device has made {settings.PerDevicePerHour} pictures in the last hour, the most allowed. Try again later.";
                return false;
            }
            cache.Set(deviceKey, device + 1, TimeSpan.FromHours(1));
            cache.Set(dayKey, day + 1, TimeSpan.FromDays(1));
        }
        reason = null;
        return true;
    }
}
