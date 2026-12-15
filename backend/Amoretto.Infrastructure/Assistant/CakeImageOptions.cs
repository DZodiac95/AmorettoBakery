namespace Amoretto.Infrastructure.Assistant;

/// <summary>The Azure OpenAI image model that draws custom cake previews. Leave Endpoint empty to turn it off.</summary>
public class CakeImageOptions
{
    public const string SectionName = "CakeImages";

    /// <summary>The Azure OpenAI resource, for example https://my-resource.openai.azure.com/.</summary>
    public string? Endpoint { get; set; }

    /// <summary>The image model's deployment name.</summary>
    public string Deployment { get; set; } = "gpt-image-2";

    /// <summary>Path of the image generation call, relative to Endpoint.</summary>
    public string Path { get; set; } = "openai/v1/images/generations?api-version=preview";

    public string Size { get; set; } = "1024x1024";

    /// <summary>low, medium or high. Higher costs more per picture.</summary>
    public string Quality { get; set; } = "medium";

    /// <summary>Most pictures one device can make per hour.</summary>
    public int PerDevicePerHour { get; set; } = 3;

    /// <summary>Most pictures the whole site can make per day, to cap the cost.</summary>
    public int PerDay { get; set; } = 50;

    /// <summary>
    /// Local development only (user secrets or CakeImages__ApiKey). In Azure the API signs in with its managed
    /// identity, which needs the Cognitive Services OpenAI User role on the resource.
    /// </summary>
    public string? ApiKey { get; set; }
}
