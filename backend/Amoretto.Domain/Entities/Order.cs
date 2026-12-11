using Amoretto.Domain.Common;
using Amoretto.Domain.Enums;
using Amoretto.Domain.Exceptions;

namespace Amoretto.Domain.Entities;

public class Order : Entity, IAuditable
{
    private static readonly Dictionary<OrderStatus, OrderStatus[]> AllowedTransitions = new()
    {
        [OrderStatus.Pending] = [OrderStatus.Confirmed, OrderStatus.Cancelled],
        [OrderStatus.Confirmed] = [OrderStatus.Baking, OrderStatus.Cancelled],
        [OrderStatus.Baking] = [OrderStatus.Delivering, OrderStatus.Cancelled],
        [OrderStatus.Delivering] = [OrderStatus.Completed, OrderStatus.Cancelled],
        [OrderStatus.Completed] = [],
        [OrderStatus.Cancelled] = [],
    };

    private readonly List<OrderItem> _items = [];

    public string OrderCode { get; private set; } = string.Empty;
    public Guid ConsumerId { get; private set; }
    public Consumer? Consumer { get; private set; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;

    public string RecipientName { get; private set; } = string.Empty;
    public string RecipientPhone { get; private set; } = string.Empty;
    public string DeliveryAddress { get; private set; } = string.Empty;
    public string? District { get; private set; }
    public DateOnly DeliveryDate { get; private set; }
    public string? DeliveryTimeSlot { get; private set; }
    public string? Note { get; private set; }

    public decimal Subtotal { get; private set; }
    public decimal DeliveryFee { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal TotalAmount { get; private set; }
    public PaymentMethod PaymentMethod { get; private set; }
    public PaymentStatus PaymentStatus { get; private set; } = PaymentStatus.Unpaid;

    public Guid? HandledByUserId { get; private set; }
    public User? HandledBy { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? UpdatedAt { get; private set; }
    public DateTime? CancelledAt { get; private set; }
    public string? CancelReason { get; private set; }

    public IReadOnlyCollection<OrderItem> Items => _items;

    public bool IsClosed => Status is OrderStatus.Completed or OrderStatus.Cancelled;

    private Order() { }

    public Order(string orderCode, Guid consumerId, string recipientName, string recipientPhone,
        string deliveryAddress, string? district, DateOnly deliveryDate, string? deliveryTimeSlot,
        string? note, decimal deliveryFee, PaymentMethod paymentMethod)
    {
        if (deliveryFee < 0) throw new DomainException("Delivery fee cannot be negative.");
        OrderCode = orderCode;
        ConsumerId = consumerId;
        RecipientName = recipientName.Trim();
        RecipientPhone = recipientPhone.Trim();
        DeliveryAddress = deliveryAddress.Trim();
        District = district;
        DeliveryDate = deliveryDate;
        DeliveryTimeSlot = deliveryTimeSlot;
        Note = note;
        DeliveryFee = deliveryFee;
        PaymentMethod = paymentMethod;
        CreatedAt = DateTime.UtcNow;
        RecalculateTotals();
    }

    public void AddItem(Pastry pastry, int quantity, string? cakeMessage)
    {
        if (!pastry.IsAvailable) throw new DomainException($"'{pastry.Name}' is not available right now.");
        if (quantity <= 0) throw new DomainException("Quantity must be at least 1.");

        _items.Add(new OrderItem(pastry, quantity, cakeMessage));
        RecalculateTotals();
    }

    public void UpdateDetails(string recipientName, string recipientPhone, string deliveryAddress, string? district,
        DateOnly deliveryDate, string? deliveryTimeSlot, string? note, PaymentMethod paymentMethod, Guid? handledByUserId)
    {
        EnsureEditable();
        RecipientName = recipientName.Trim();
        RecipientPhone = recipientPhone.Trim();
        DeliveryAddress = deliveryAddress.Trim();
        District = district;
        DeliveryDate = deliveryDate;
        DeliveryTimeSlot = deliveryTimeSlot;
        Note = note;
        PaymentMethod = paymentMethod;
        HandledByUserId = handledByUserId ?? HandledByUserId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void ReplaceItems(IReadOnlyList<(Pastry Pastry, int Quantity, string? CakeMessage)> items)
    {
        EnsureEditable();
        if (items.Count == 0) throw new DomainException("Add at least one item.");

        var previousPrices = _items.GroupBy(i => i.PastryId).ToDictionary(g => g.Key, g => g.First().UnitPrice);
        var next = new List<OrderItem>();
        foreach (var (pastry, quantity, cakeMessage) in items)
        {
            if (quantity <= 0) throw new DomainException("Quantity must be at least 1.");
            if (previousPrices.TryGetValue(pastry.Id, out var price))
            {
                next.Add(new OrderItem(pastry, quantity, cakeMessage, price));
            }
            else
            {
                if (!pastry.IsAvailable) throw new DomainException($"'{pastry.Name}' is not available right now.");
                next.Add(new OrderItem(pastry, quantity, cakeMessage));
            }
        }

        _items.Clear();
        _items.AddRange(next);
        RecalculateTotals();
        UpdatedAt = DateTime.UtcNow;
    }

    private void EnsureEditable()
    {
        if (IsClosed) throw new DomainException("Completed or cancelled orders can't be edited.");
    }

    public void AssignHandler(Guid userId)
    {
        HandledByUserId = userId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void ChangeStatus(OrderStatus newStatus, Guid? handledByUserId)
    {
        if (newStatus == Status) return;
        if (!AllowedTransitions[Status].Contains(newStatus))
            throw new InvalidOrderStatusTransitionException(Status, newStatus);

        Status = newStatus;
        HandledByUserId = handledByUserId ?? HandledByUserId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void Cancel(string? reason, Guid? handledByUserId)
    {
        ChangeStatus(OrderStatus.Cancelled, handledByUserId);
        CancelledAt = DateTime.UtcNow;
        CancelReason = reason;
    }

    public void CancelByConsumer(string? reason)
    {
        if (Status != OrderStatus.Pending)
            throw new DomainException("This order is already being prepared. Please contact us to cancel it.");
        Cancel(reason, handledByUserId: null);
    }

    public void SetPaymentStatus(PaymentStatus status, Guid? handledByUserId)
    {
        PaymentStatus = status;
        HandledByUserId = handledByUserId ?? HandledByUserId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void ApplyDiscount(decimal amount)
    {
        if (amount < 0 || amount > Subtotal + DeliveryFee) throw new DomainException("Invalid discount amount.");
        DiscountAmount = amount;
        RecalculateTotals();
    }

    private void RecalculateTotals()
    {
        Subtotal = _items.Sum(i => i.LineTotal);
        TotalAmount = Subtotal + DeliveryFee - DiscountAmount;
    }
}

public class OrderItem : Entity
{
    public Guid OrderId { get; private set; }
    public Guid PastryId { get; private set; }
    public Pastry? Pastry { get; private set; }
    public string PastryName { get; private set; } = string.Empty;
    public decimal UnitPrice { get; private set; }
    public int Quantity { get; private set; }
    public decimal LineTotal { get; private set; }
    public string? CakeMessage { get; private set; }

    private OrderItem() { }

    internal OrderItem(Pastry pastry, int quantity, string? cakeMessage, decimal? unitPrice = null)
    {
        PastryId = pastry.Id;
        PastryName = pastry.Name;
        UnitPrice = unitPrice ?? pastry.Price;
        Quantity = quantity;
        LineTotal = UnitPrice * quantity;
        CakeMessage = string.IsNullOrWhiteSpace(cakeMessage) ? null : cakeMessage.Trim();
    }
}
