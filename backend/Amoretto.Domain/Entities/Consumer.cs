namespace Amoretto.Domain.Entities;

public class Consumer : Account
{
    private readonly List<Order> _orders = [];
    public IReadOnlyCollection<Order> Orders => _orders;

    private Consumer() { }

    public Consumer(string username, string fullName, string? email, string phoneNumber)
    {
        SetProfile(username, fullName, email, phoneNumber);
        CreatedAt = DateTime.UtcNow;
    }

    public void UpdateProfile(string fullName, string? phoneNumber)
    {
        SetProfile(Username, fullName, Email, phoneNumber);
        UpdatedAt = DateTime.UtcNow;
    }
}
