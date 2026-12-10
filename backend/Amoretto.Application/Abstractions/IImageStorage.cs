namespace Amoretto.Application.Abstractions;

public interface IImageStorage
{
    Task<string> SaveAsync(Stream content, string folder, string extension, CancellationToken ct);
}
