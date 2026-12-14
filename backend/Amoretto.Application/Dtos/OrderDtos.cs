using Amoretto.Domain.Enums;

namespace Amoretto.Application.Dtos;

public record OrderLookupRequest(string PhoneNumber);

/// <summary>One line of an order that hasn't been placed yet, priced from today's menu.</summary>
public record OrderPreviewLine(Guid PastryId, string Name, int Quantity, decimal UnitPrice, decimal LineTotal, string? CakeMessage);

/// <summary>An order checked against the same rules as placing it, but not saved.</summary>
public record OrderPreview(
    PlaceOrderRequest Order,
    IReadOnlyList<OrderPreviewLine> Lines,
    decimal Subtotal,
    decimal DeliveryFee,
    decimal Total);

public record OrderItemRequest(Guid PastryId, int Quantity, string? CakeMessage);

public record PlaceOrderRequest(
    string RecipientName,
    string RecipientPhone,
    string DeliveryAddress,
    string? District,
    DateOnly DeliveryDate,
    string? DeliveryTimeSlot,
    string? Note,
    PaymentMethod PaymentMethod,
    IReadOnlyList<OrderItemRequest> Items);

public record CustomOrderRequest(
    string RecipientName,
    string RecipientPhone,
    string DeliveryAddress,
    string? District,
    DateOnly DeliveryDate,
    string? DeliveryTimeSlot,
    string Description,
    string? Note,
    PaymentMethod PaymentMethod,
    string? RequestImageUrl = null);

public record UpdateOrderRequest(
    string RecipientName,
    string RecipientPhone,
    string DeliveryAddress,
    string? District,
    DateOnly DeliveryDate,
    string? DeliveryTimeSlot,
    string? Note,
    PaymentMethod PaymentMethod,
    IReadOnlyList<OrderItemRequest> Items,
    OrderStatus Status,
    PaymentStatus PaymentStatus,
    string? CustomDesign = null,
    string? CustomImageUrl = null,
    decimal? CustomPrice = null)
{
    public PlaceOrderRequest ToPlaceRequest() =>
        new(RecipientName, RecipientPhone, DeliveryAddress, District, DeliveryDate, DeliveryTimeSlot, Note, PaymentMethod, Items);

    public CustomOrderRequest ToCustomRequest(string description) =>
        new(RecipientName, RecipientPhone, DeliveryAddress, District, DeliveryDate, DeliveryTimeSlot, description, Note, PaymentMethod);
}

public record OrderItemDto(Guid Id, Guid PastryId, string PastryName, decimal UnitPrice, int Quantity, decimal LineTotal, string? CakeMessage);

public record OrderDto(
    Guid Id,
    string OrderCode,
    OrderStatus Status,
    string RecipientName,
    string RecipientPhone,
    string DeliveryAddress,
    string? District,
    DateOnly DeliveryDate,
    string? DeliveryTimeSlot,
    string? Note,
    decimal Subtotal,
    decimal DeliveryFee,
    decimal DiscountAmount,
    decimal TotalAmount,
    PaymentMethod PaymentMethod,
    PaymentStatus PaymentStatus,
    DateTime CreatedAt,
    DateTime? CancelledAt,
    string? CancelReason,
    IReadOnlyList<OrderItemDto> Items,
    bool IsCustom,
    string? CustomRequest,
    string? CustomDesign,
    string? CustomImageUrl,
    decimal? CustomPrice,
    string? CustomRequestImageUrl);

public record OrderSummaryDto(
    Guid Id,
    string OrderCode,
    OrderStatus Status,
    string RecipientName,
    string RecipientPhone,
    DateOnly DeliveryDate,
    string? DeliveryTimeSlot,
    decimal TotalAmount,
    PaymentMethod PaymentMethod,
    PaymentStatus PaymentStatus,
    DateTime CreatedAt,
    bool IsCustom,
    decimal? CustomPrice);

public record OrderSearchQuery(OrderStatus? Status, DateOnly? DeliveryDate, int Page = 1, int PageSize = 20);

public record UpdateOrderStatusRequest(OrderStatus Status);

public record UpdatePaymentStatusRequest(PaymentStatus PaymentStatus);

public record CancelOrderRequest(string? Reason);
