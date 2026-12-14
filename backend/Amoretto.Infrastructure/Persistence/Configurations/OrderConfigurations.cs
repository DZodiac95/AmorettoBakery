using Amoretto.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Amoretto.Infrastructure.Persistence.Configurations;

internal class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> e)
    {
        e.ToTable("Orders");
        e.Property(x => x.OrderCode).HasMaxLength(20).IsRequired();
        e.HasIndex(x => x.OrderCode).IsUnique();

        e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        e.Property(x => x.PaymentMethod).HasConversion<string>().HasMaxLength(20);
        e.Property(x => x.PaymentStatus).HasConversion<string>().HasMaxLength(20);

        e.Property(x => x.RecipientName).HasMaxLength(100).IsRequired();
        e.Property(x => x.RecipientPhone).HasMaxLength(20).IsRequired();
        e.Property(x => x.DeliveryAddress).HasMaxLength(300).IsRequired();
        e.Property(x => x.District).HasMaxLength(50);
        e.Property(x => x.DeliveryTimeSlot).HasMaxLength(20);
        e.Property(x => x.Note).HasMaxLength(500);
        e.Property(x => x.CancelReason).HasMaxLength(300);
        e.Property(x => x.CustomRequest).HasMaxLength(1000);
        e.Property(x => x.CustomRequestImageUrl).HasMaxLength(500);
        e.Property(x => x.CustomDesign).HasMaxLength(1000);
        e.Property(x => x.CustomImageUrl).HasMaxLength(500);
        e.Property(x => x.CustomPrice).HasPrecision(12, 0);

        e.Property(x => x.Subtotal).HasPrecision(12, 0);
        e.Property(x => x.DeliveryFee).HasPrecision(12, 0);
        e.Property(x => x.DiscountAmount).HasPrecision(12, 0);
        e.Property(x => x.TotalAmount).HasPrecision(12, 0)
            .HasComputedColumnSql("[Subtotal] + [DeliveryFee] - [DiscountAmount]", stored: true);

        e.Property(x => x.CreatedAt).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSUTCDATETIME()");
        e.Property(x => x.UpdatedAt).HasColumnType("datetime2(0)");
        e.Property(x => x.CancelledAt).HasColumnType("datetime2(0)");

        e.HasOne(x => x.HandledBy).WithMany().HasForeignKey(x => x.HandledByUserId).OnDelete(DeleteBehavior.Restrict);
        e.HasMany(x => x.Items).WithOne().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> e)
    {
        e.ToTable("OrderItems");
        e.Property(x => x.Id).ValueGeneratedNever();
        e.Property(x => x.PastryName).HasMaxLength(100).IsRequired();
        e.Property(x => x.UnitPrice).HasPrecision(12, 0);
        e.Property(x => x.LineTotal).HasPrecision(12, 0)
            .HasComputedColumnSql("[UnitPrice] * [Quantity]", stored: true);
        e.Property(x => x.CakeMessage).HasMaxLength(100);
        e.HasOne(x => x.Pastry).WithMany().HasForeignKey(x => x.PastryId).OnDelete(DeleteBehavior.Restrict);
    }
}
