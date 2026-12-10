using Amoretto.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Amoretto.Infrastructure.Persistence.Configurations;

internal static class AccountMapping
{
    public static void MapAccount<T>(this EntityTypeBuilder<T> e) where T : Account
    {
        e.HasKey(x => x.Id);
        e.Property(x => x.Username).HasMaxLength(50).IsRequired();
        e.HasIndex(x => x.Username).IsUnique();
        e.Property(x => x.FullName).HasMaxLength(100).IsRequired();
        e.Property(x => x.Email).HasMaxLength(256);
        e.HasIndex(x => x.Email).IsUnique().HasFilter("[Email] IS NOT NULL");
        e.Property(x => x.PhoneNumber).HasMaxLength(20);
        e.Property(x => x.PasswordHash).HasMaxLength(500).IsRequired();
        e.Property(x => x.IsActive).HasDefaultValue(true);
        e.Property(x => x.CreatedAt).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSUTCDATETIME()");
        e.Property(x => x.UpdatedAt).HasColumnType("datetime2(0)");
        e.Property(x => x.LastLoginAt).HasColumnType("datetime2(0)");
    }
}

internal class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> e)
    {
        e.ToTable("Users");
        e.MapAccount();
        e.HasMany(x => x.UserRoles).WithOne(x => x.User).HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal class ConsumerConfiguration : IEntityTypeConfiguration<Consumer>
{
    public void Configure(EntityTypeBuilder<Consumer> e)
    {
        e.ToTable("Consumers");
        e.MapAccount();
        e.Property(x => x.PhoneNumber).IsRequired();
        e.HasMany(x => x.Orders).WithOne(x => x.Consumer).HasForeignKey(x => x.ConsumerId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> e)
    {
        e.ToTable("Roles");
        e.Property(x => x.Name).HasMaxLength(50).IsRequired();
        e.HasIndex(x => x.Name).IsUnique();
        e.Property(x => x.Description).HasMaxLength(200);
        e.Property(x => x.CreatedAt).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSUTCDATETIME()");
        e.HasMany(x => x.RolePermissions).WithOne(x => x.Role).HasForeignKey(x => x.RoleId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal class PermissionConfiguration : IEntityTypeConfiguration<Permission>
{
    public void Configure(EntityTypeBuilder<Permission> e)
    {
        e.ToTable("Permissions");
        e.Property(x => x.Code).HasMaxLength(100).IsRequired();
        e.HasIndex(x => x.Code).IsUnique();
        e.Property(x => x.Module).HasMaxLength(50).IsRequired();
        e.Property(x => x.Description).HasMaxLength(200);
    }
}

internal class UserRoleConfiguration : IEntityTypeConfiguration<UserRole>
{
    public void Configure(EntityTypeBuilder<UserRole> e)
    {
        e.ToTable("UserRoles");
        e.HasKey(x => new { x.UserId, x.RoleId });
        e.Property(x => x.AssignedAt).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSUTCDATETIME()");
        e.HasOne(x => x.Role).WithMany().HasForeignKey(x => x.RoleId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal class RolePermissionConfiguration : IEntityTypeConfiguration<RolePermission>
{
    public void Configure(EntityTypeBuilder<RolePermission> e)
    {
        e.ToTable("RolePermissions");
        e.HasKey(x => new { x.RoleId, x.PermissionId });
        e.HasOne(x => x.Permission).WithMany().HasForeignKey(x => x.PermissionId).OnDelete(DeleteBehavior.Cascade);
    }
}
