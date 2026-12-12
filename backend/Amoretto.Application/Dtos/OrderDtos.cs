using Amoretto.Domain.Enums;

namespace Amoretto.Application.Dtos;

public record OrderLookupRequest(string PhoneNumber);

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
    PaymentStatus PaymentStatus)
{
    public PlaceOrderRequest ToPlaceRequest() =>
        new(RecipientName, RecipientPhone, DeliveryAddress, District, DeliveryDate, DeliveryTimeSlot, Note, PaymentMethod, Items);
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
    IReadOnlyList<OrderItemDto> Items);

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
    DateTime CreatedAt);

public record OrderSearchQuery(OrderStatus? Status, DateOnly? DeliveryDate, int Page = 1, int PageSize = 20);

public record UpdateOrderStatusRequest(OrderStatus Status);

public record UpdatePaymentStatusRequest(PaymentStatus PaymentStatus);

public record CancelOrderRequest(string? Reason);
