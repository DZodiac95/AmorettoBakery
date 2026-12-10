using Amoretto.Domain.Common;
using Amoretto.Domain.Exceptions;

namespace Amoretto.Domain.Entities;

public class Role : Entity
{
    private readonly List<RolePermission> _rolePermissions = [];

    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsSystem { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public IReadOnlyCollection<RolePermission> RolePermissions => _rolePermissions;

    private Role() { }

    public Role(string name, string? description)
    {
        Name = name.Trim();
        Description = description;
        CreatedAt = DateTime.UtcNow;
    }

    public void Grant(Permission permission)
    {
        if (_rolePermissions.Any(rp => rp.PermissionId == permission.Id)) return;
        _rolePermissions.Add(new RolePermission(this, permission));
    }

    public void Revoke(Guid permissionId) => _rolePermissions.RemoveAll(rp => rp.PermissionId == permissionId);

    public void EnsureCanBeDeleted()
    {
        if (IsSystem) throw new DomainException($"The built-in role '{Name}' cannot be deleted.");
    }
}

public class Permission : Entity
{
    public string Code { get; private set; } = string.Empty;
    public string Module { get; private set; } = string.Empty;
    public string? Description { get; private set; }

    private Permission() { }
}

public class RolePermission
{
    public Guid RoleId { get; private set; }
    public Role? Role { get; private set; }
    public Guid PermissionId { get; private set; }
    public Permission? Permission { get; private set; }

    private RolePermission() { }

    internal RolePermission(Role role, Permission permission)
    {
        Role = role; RoleId = role.Id;
        Permission = permission; PermissionId = permission.Id;
    }
}

public class UserRole
{
    public Guid UserId { get; private set; }
    public User? User { get; private set; }
    public Guid RoleId { get; private set; }
    public Role? Role { get; private set; }
    public DateTime AssignedAt { get; private set; }

    private UserRole() { }

    internal UserRole(User user, Role role)
    {
        User = user; UserId = user.Id;
        Role = role; RoleId = role.Id;
        AssignedAt = DateTime.UtcNow;
    }
}
