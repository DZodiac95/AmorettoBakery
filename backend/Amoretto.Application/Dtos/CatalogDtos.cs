namespace Amoretto.Application.Dtos;

public record CategoryDto(Guid Id, string Name, string Slug, int SortOrder);

public record CategoryRequest(string Name, int SortOrder);

public record PastryDto(
    Guid Id,
    string Name,
    string Slug,
    string? Description,
    decimal Price,
    string? ImageUrl,
    bool IsFeatured,
    bool IsAvailable,
    Guid CategoryId,
    string CategoryName);

public record PastryRequest(
    Guid CategoryId,
    string Name,
    string? Description,
    decimal Price,
    string? ImageUrl,
    bool IsFeatured,
    bool IsAvailable = true);

public record PastryQuery(string? Category, bool? Featured, bool IncludeUnavailable = false);
