using Amoretto.Application.Abstractions;
using Amoretto.Domain.Exceptions;

namespace Amoretto.Application.Services;

public interface IImageUploadService
{
    Task<string> SavePastryImageAsync(Stream content, long length, CancellationToken ct);
    Task<string> SaveCustomCakeImageAsync(Stream content, long length, CancellationToken ct);
    Task<string> SaveCustomRequestImageAsync(Stream content, long length, CancellationToken ct);
}

public class ImageUploadService(IImageStorage storage) : IImageUploadService
{
    public const long MaxBytes = 5 * 1024 * 1024;
    public const string CustomRequestFolder = "custom-requests";

    public Task<string> SavePastryImageAsync(Stream content, long length, CancellationToken ct) =>
        SaveAsync(content, length, "pastries", ct);

    public Task<string> SaveCustomCakeImageAsync(Stream content, long length, CancellationToken ct) =>
        SaveAsync(content, length, "custom-cakes", ct);

    public Task<string> SaveCustomRequestImageAsync(Stream content, long length, CancellationToken ct) =>
        SaveAsync(content, length, CustomRequestFolder, ct);

    private async Task<string> SaveAsync(Stream content, long length, string folder, CancellationToken ct)
    {
        if (length <= 0) throw new DomainException("Please choose an image to upload.");
        if (length > MaxBytes) throw new DomainException("The image is too large. Please choose one under 5 MB.");

        using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer, ct);
        var extension = DetectExtension(buffer.GetBuffer().AsSpan(0, (int)buffer.Length))
            ?? throw new DomainException("Please upload a JPG, PNG or WebP image.");

        buffer.Position = 0;
        return await storage.SaveAsync(buffer, folder, extension, ct);
    }

    private static string? DetectExtension(ReadOnlySpan<byte> b)
    {
        if (b.Length >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return ".jpg";
        if (b.Length >= 8 && b[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return ".png";
        if (b.Length >= 12 && b[..4].SequenceEqual("RIFF"u8) && b[8..12].SequenceEqual("WEBP"u8)) return ".webp";
        return null;
    }
}
