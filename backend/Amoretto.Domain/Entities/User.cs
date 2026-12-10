namespace Amoretto.Domain.Entities;

public class User : Account
{
    private readonly List<UserRole> _userRoles = [];
    public IReadOnlyCollection<UserRole> UserRoles => _userRoles;

    private User() { }

    public User(string username, string fullName, string email, string? phoneNumber)
    {
        SetProfile(username, fullName, email, phoneNumber);
        CreatedAt = DateTime.UtcNow;
    }

    public void AssignRole(Role role)
    {
        if (_userRoles.Any(ur => ur.RoleId == role.Id)) return;
        _userRoles.Add(new UserRole(this, role));
    }

    public void RemoveRole(Guid roleId) => _userRoles.RemoveAll(ur => ur.RoleId == roleId);

    public IReadOnlyCollection<string> GetPermissionCodes() =>
        _userRoles
            .SelectMany(ur => ur.Role!.RolePermissions)
            .Select(rp => rp.Permission!.Code)
            .Distinct()
            .ToList();
}
