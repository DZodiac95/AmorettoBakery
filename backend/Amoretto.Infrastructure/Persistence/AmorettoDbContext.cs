using Amoretto.Domain.Entities;
using Amoretto.Domain.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Amoretto.Infrastructure.Persistence;

public class AmorettoDbContext(DbContextOptions<AmorettoDbContext> options) : DbContext(options), IUnitOfWork
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<Consumer> Consumers => Set<Consumer>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Pastry> Pastries => Set<Pastry>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AmorettoDbContext).Assembly);

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            var id = entity.FindProperty(nameof(Domain.Common.Entity.Id));
            if (id is not null && id.ClrType == typeof(Guid)) id.ValueGenerated = Microsoft.EntityFrameworkCore.Metadata.ValueGenerated.Never;
        }
    }
}
