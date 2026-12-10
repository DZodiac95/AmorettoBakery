using Amoretto.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Amoretto.Infrastructure.Persistence.Configurations;

internal class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> e)
    {
        e.ToTable("Categories");
        e.Property(x => x.Name).HasMaxLength(50).IsRequired();
        e.Property(x => x.Slug).HasMaxLength(50).IsRequired();
        e.HasIndex(x => x.Slug).IsUnique();
        e.HasMany(x => x.Pastries).WithOne(x => x.Category).HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal class PastryConfiguration : IEntityTypeConfiguration<Pastry>
{
    public void Configure(EntityTypeBuilder<Pastry> e)
    {
        e.ToTable("Pastries");
        e.Property(x => x.Name).HasMaxLength(100).IsRequired();
        e.Property(x => x.Slug).HasMaxLength(100).IsRequired();
        e.HasIndex(x => x.Slug).IsUnique();
        e.Property(x => x.Description).HasMaxLength(1000);
        e.Property(x => x.Price).HasPrecision(12, 0);
        e.Property(x => x.ImageUrl).HasMaxLength(300);
        e.Property(x => x.IsAvailable).HasDefaultValue(true);
        e.Property(x => x.CreatedAt).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSUTCDATETIME()");
        e.Property(x => x.UpdatedAt).HasColumnType("datetime2(0)");
        e.HasOne<User>().WithMany().HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne<User>().WithMany().HasForeignKey(x => x.UpdatedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
