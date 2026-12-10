using Amoretto.Domain.Common;

namespace Amoretto.Domain.Entities;

public abstract class Account : Entity, IAuditable
{
    public string Username { get; protected set; } = string.Empty;
    public string FullName { get; protected set; } = string.Empty;
    public string? Email { get; protected set; }
    public string? PhoneNumber { get; protected set; }
    public string PasswordHash { get; protected set; } = string.Empty;
    public bool IsActive { get; protected set; } = true;
    public DateTime? LastLoginAt { get; protected set; }
    public DateTime CreatedAt { get; protected set; }
    public DateTime? UpdatedAt { get; protected set; }

    protected void SetProfile(string username, string fullName, string? email, string? phoneNumber)
    {
        Username = Normalize(username);
        FullName = fullName.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : Normalize(email);
        PhoneNumber = string.IsNullOrWhiteSpace(phoneNumber) ? null : phoneNumber.Trim();
    }

    public void SetPasswordHash(string hash) { PasswordHash = hash; UpdatedAt = DateTime.UtcNow; }
    public void RecordLogin() => LastLoginAt = DateTime.UtcNow;
    public void Deactivate() { IsActive = false; UpdatedAt = DateTime.UtcNow; }
    public void Activate() { IsActive = true; UpdatedAt = DateTime.UtcNow; }

    public static string Normalize(string value) => value.Trim().ToLowerInvariant();
}
