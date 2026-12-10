using Amoretto.Domain.Common;
using Amoretto.Domain.Exceptions;

namespace Amoretto.Domain.Entities;

public class Pastry : Entity, IAuditable
{
    public Guid CategoryId { get; private set; }
    public Category? Category { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public decimal Price { get; private set; }
    public string? ImageUrl { get; private set; }
    public bool IsFeatured { get; private set; }
    public bool IsAvailable { get; private set; } = true;
    public Guid? CreatedByUserId { get; private set; }
    public Guid? UpdatedByUserId { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? UpdatedAt { get; private set; }

    private Pastry() { }

    public Pastry(Guid categoryId, string name, string slug, string? description, decimal price,
        string? imageUrl, bool isFeatured, bool isAvailable, Guid? createdByUserId)
    {
        Apply(categoryId, name, slug, description, price, imageUrl, isFeatured, isAvailable);
        CreatedByUserId = createdByUserId;
        CreatedAt = DateTime.UtcNow;
    }

    public void Update(Guid categoryId, string name, string slug, string? description, decimal price,
        string? imageUrl, bool isFeatured, bool isAvailable, Guid? updatedByUserId)
    {
        Apply(categoryId, name, slug, description, price, imageUrl, isFeatured, isAvailable);
        UpdatedByUserId = updatedByUserId;
        UpdatedAt = DateTime.UtcNow;
    }

    private void Apply(Guid categoryId, string name, string slug, string? description, decimal price,
        string? imageUrl, bool isFeatured, bool isAvailable)
    {
        if (price < 0) throw new DomainException("Price cannot be negative.");
        CategoryId = categoryId;
        Name = name.Trim();
        Slug = slug;
        Description = description;
        Price = price;
        ImageUrl = imageUrl;
        IsFeatured = isFeatured;
        IsAvailable = isAvailable;
    }
}
