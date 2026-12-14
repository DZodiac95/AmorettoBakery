using Amoretto.Application.Dtos;
using Amoretto.Domain.Entities;

namespace Amoretto.Application.Mapping;

public static class MappingExtensions
{
    public static CategoryDto ToDto(this Category c) => new(c.Id, c.Name, c.Slug, c.SortOrder);

    public static PastryDto ToDto(this Pastry p) => new(
        p.Id, p.Name, p.Slug, p.Description, p.Price, p.ImageUrl,
        p.IsFeatured, p.IsAvailable, p.CategoryId, p.Category?.Name ?? string.Empty);

    public static ConsumerDto ToDto(this Consumer c) => new(c.Id, c.Username, c.FullName, c.Email, c.PhoneNumber!);

    public static StaffDto ToDto(this User u, IReadOnlyCollection<string> roles, IReadOnlyCollection<string> permissions) =>
        new(u.Id, u.Username, u.FullName, u.Email, roles, permissions);

    public static OrderItemDto ToDto(this OrderItem i) =>
        new(i.Id, i.PastryId, i.PastryName, i.UnitPrice, i.Quantity, i.LineTotal, i.CakeMessage);

    public static OrderDto ToDto(this Order o) => new(
        o.Id, o.OrderCode, o.Status, o.RecipientName, o.RecipientPhone, o.DeliveryAddress, o.District,
        o.DeliveryDate, o.DeliveryTimeSlot, o.Note, o.Subtotal, o.DeliveryFee, o.DiscountAmount, o.TotalAmount,
        o.PaymentMethod, o.PaymentStatus, o.CreatedAt, o.CancelledAt, o.CancelReason,
        o.Items.Select(i => i.ToDto()).ToList(),
        o.IsCustom, o.CustomRequest, o.CustomDesign, o.CustomImageUrl, o.CustomPrice, o.CustomRequestImageUrl);

    public static OrderSummaryDto ToSummaryDto(this Order o) => new(
        o.Id, o.OrderCode, o.Status, o.RecipientName, o.RecipientPhone, o.DeliveryDate, o.DeliveryTimeSlot,
        o.TotalAmount, o.PaymentMethod, o.PaymentStatus, o.CreatedAt, o.IsCustom, o.CustomPrice);
}
