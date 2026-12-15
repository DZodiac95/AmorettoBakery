namespace Amoretto.Application.Assistant;

/// <summary>An AI picture of a custom cake the customer described in the chat. Only a preview of the idea.</summary>
/// <param name="ImageUrl">Where the picture is saved. The API returns it as a full URL.</param>
/// <param name="Description">Short summary of the cake, in the customer's language, for the custom cake request.</param>
public record CakePreview(string ImageUrl, string Description);

/// <summary>Draws cake pictures with an image model. Returns JPEG bytes.</summary>
public interface ICakeImageGenerator
{
    /// <summary>False when no image model is set up, so the assistant doesn't offer pictures.</summary>
    bool IsEnabled { get; }

    Task<byte[]> GenerateAsync(string prompt, CancellationToken ct = default);
}

/// <summary>The image model refused the picture, for example because of its content rules.</summary>
public class CakeImageRejectedException(string message, Exception? inner = null) : Exception(message, inner);

/// <summary>Limits how many pictures one device, and the whole site, can make, because each one costs money.</summary>
public interface ICakeImageQuota
{
    /// <summary>Takes one picture from the allowance, or returns why it can't.</summary>
    bool TryTake(string clientKey, out string? reason);
}
