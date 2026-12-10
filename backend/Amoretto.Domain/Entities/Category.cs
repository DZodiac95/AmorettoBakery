using Amoretto.Domain.Common;

namespace Amoretto.Domain.Entities;

public class Category : Entity
{
    private readonly List<Pastry> _pastries = [];

    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public int SortOrder { get; private set; }
    public IReadOnlyCollection<Pastry> Pastries => _pastries;

    private Category() { }

    public Category(string name, string slug, int sortOrder)
    {
        Name = name.Trim();
        Slug = slug;
        SortOrder = sortOrder;
    }

    public void Update(string name, int sortOrder)
    {
        Name = name.Trim();
        SortOrder = sortOrder;
    }
}
