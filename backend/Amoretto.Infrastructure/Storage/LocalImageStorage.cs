using Amoretto.Application.Abstractions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace Amoretto.Infrastructure.Storage;

public class ImageStorageOptions
{
    public const string SectionName = "ImageStorage";
    public const string RequestPath = "/uploads";

    public string RootPath { get; set; } = "uploads";

    public string ResolveRoot(string contentRoot) =>
        Path.IsPathRooted(RootPath) ? RootPath : Path.Combine(contentRoot, RootPath);
}

public class LocalImageStorage(IOptions<ImageStorageOptions> options, IHostEnvironment environment) : IImageStorage
{
    public async Task<string> SaveAsync(Stream content, string folder, string extension, CancellationToken ct)
    {
        var directory = Path.Combine(options.Value.ResolveRoot(environment.ContentRootPath), folder);
        Directory.CreateDirectory(directory);

        var fileName = $"{Guid.NewGuid():N}{extension}";
        await using (var file = new FileStream(Path.Combine(directory, fileName), FileMode.CreateNew, FileAccess.Write))
        {
            await content.CopyToAsync(file, ct);
        }

        return $"{ImageStorageOptions.RequestPath}/{folder}/{fileName}";
    }
}
