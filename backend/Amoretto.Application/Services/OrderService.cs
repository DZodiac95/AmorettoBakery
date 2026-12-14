using System.Security.Cryptography;
using Amoretto.Application.Abstractions;
using Amoretto.Application.Common;
using Amoretto.Application.Dtos;
using Amoretto.Application.Mapping;
using Amoretto.Domain.Entities;
using Amoretto.Domain.Enums;
using Amoretto.Domain.Exceptions;
using Amoretto.Domain.Repositories;
using FluentValidation;
using Microsoft.Extensions.Options;

namespace Amoretto.Application.Services;

public interface IOrderService
{
    Task<OrderDto> PlaceAsync(Guid consumerId, PlaceOrderRequest request, CancellationToken ct = default);
    Task<OrderDto> PlaceAsGuestAsync(PlaceOrderRequest request, CancellationToken ct = default);

    /// <summary>Checks an order against the same rules as placing it and prices it, without saving anything.</summary>
    Task<OrderPreview> PreviewAsync(PlaceOrderRequest request, CancellationToken ct = default);
    Task<OrderDto> PlaceCustomAsync(Guid consumerId, CustomOrderRequest request, CancellationToken ct = default);
    Task<OrderDto> PlaceCustomAsGuestAsync(CustomOrderRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<OrderDto>> LookupAsync(OrderLookupRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<OrderSummaryDto>> ListMineAsync(Guid consumerId, CancellationToken ct = default);
    Task<OrderDto> GetMineAsync(Guid consumerId, string orderCode, CancellationToken ct = default);
    Task<OrderDto> CancelMineAsync(Guid consumerId, string orderCode, CancelOrderRequest request, CancellationToken ct = default);

    Task<OrderDto> CreateForCustomerAsync(PlaceOrderRequest request, Guid byUserId, CancellationToken ct = default);
    Task<PagedResult<OrderSummaryDto>> SearchAsync(OrderSearchQuery query, CancellationToken ct = default);
    Task<OrderDto> GetAsync(Guid orderId, CancellationToken ct = default);
    Task<OrderDto> ChangeStatusAsync(Guid orderId, OrderStatus status, Guid byUserId, CancellationToken ct = default);
    Task<OrderDto> ChangePaymentStatusAsync(Guid orderId, PaymentStatus status, Guid byUserId, CancellationToken ct = default);
    Task<OrderDto> CancelAsync(Guid orderId, CancelOrderRequest request, Guid byUserId, CancellationToken ct = default);
    Task<OrderDto> UpdateAsync(Guid orderId, UpdateOrderRequest request, Guid byUserId, CancellationToken ct = default);
    Task DeleteAsync(Guid orderId, CancellationToken ct = default);
}

public class OrderService(
    IOrderRepository orders,
    IPastryRepository pastries,
    IConsumerRepository consumers,
    IPasswordHasher passwordHasher,
    IUnitOfWork unitOfWork,
    IValidator<PlaceOrderRequest> placeValidator,
    IValidator<CustomOrderRequest> customValidator,
    IValidator<OrderSearchQuery> searchValidator,
    IValidator<OrderLookupRequest> lookupValidator,
    IOptions<OrderOptions> options) : IOrderService
{
    private readonly OrderOptions _options = options.Value;

    public Task<OrderDto> PlaceAsync(Guid consumerId, PlaceOrderRequest request, CancellationToken ct = default) =>
        CreateAsync(request, _ => Task.FromResult(consumerId), handledByUserId: null, ct);

    public Task<OrderDto> PlaceAsGuestAsync(PlaceOrderRequest request, CancellationToken ct = default) =>
        CreateAsync(request, c => FindOrCreateConsumerAsync(request.RecipientName, request.RecipientPhone, c), handledByUserId: null, ct);

    public Task<OrderDto> PlaceCustomAsync(Guid consumerId, CustomOrderRequest request, CancellationToken ct = default) =>
        CreateCustomAsync(request, _ => Task.FromResult(consumerId), ct);

    public Task<OrderDto> PlaceCustomAsGuestAsync(CustomOrderRequest request, CancellationToken ct = default) =>
        CreateCustomAsync(request, c => FindOrCreateConsumerAsync(request.RecipientName, request.RecipientPhone, c), ct);

    private async Task<OrderDto> CreateCustomAsync(CustomOrderRequest request, Func<CancellationToken, Task<Guid>> resolveConsumer,
        CancellationToken ct)
    {
        await customValidator.ValidateAndThrowAsync(request, ct);

        var nowLocal = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, GetTimeZone());
        var earliest = DateOnly.FromDateTime(nowLocal).AddDays(_options.CustomCakeNoticeDays);
        if (request.DeliveryDate < earliest)
            throw new DomainException(
                $"Custom cakes need {_options.CustomCakeNoticeDays} days' notice. The earliest date is {earliest:dd/MM/yyyy}.");

        var consumerId = await resolveConsumer(ct);
        var order = new Order(await NewOrderCodeAsync(nowLocal, ct), consumerId, request.RecipientName,
            request.RecipientPhone, request.DeliveryAddress, request.District, request.DeliveryDate,
            request.DeliveryTimeSlot, request.Note, _options.DeliveryFee, request.PaymentMethod);
        order.MakeCustom(request.Description, request.RequestImageUrl);

        orders.Add(order);
        await unitOfWork.SaveChangesAsync(ct);
        return (await orders.GetWithItemsAsync(order.Id, ct))!.ToDto();
    }

    public Task<OrderDto> CreateForCustomerAsync(PlaceOrderRequest request, Guid byUserId, CancellationToken ct = default) =>
        CreateAsync(request, c => FindOrCreateConsumerAsync(request.RecipientName, request.RecipientPhone, c), byUserId, ct);

    private async Task<Guid> FindOrCreateConsumerAsync(string name, string phoneNumber, CancellationToken ct)
    {
        var phone = new string(phoneNumber.Where(c => char.IsDigit(c) || c == '+').ToArray());
        var existing = await consumers.GetByPhoneAsync(phone, ct);
        if (existing is not null) return existing.Id;

        var username = $"guest{phone.TrimStart('+')}";
        for (var n = 2; await consumers.UsernameExistsAsync(username, ct); n++)
            username = $"guest{phone.TrimStart('+')}-{n}";

        var consumer = new Consumer(username, name, null, phone);
        consumer.SetPasswordHash(passwordHasher.Hash(Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))));
        consumers.Add(consumer);
        return consumer.Id;
    }

    public async Task<OrderPreview> PreviewAsync(PlaceOrderRequest request, CancellationToken ct = default)
    {
        var (_, found) = await CheckAsync(request, ct);
        var lines = request.Items.Select(i =>
        {
            var pastry = found[i.PastryId];
            if (!pastry.IsAvailable) throw new DomainException($"'{pastry.Name}' is not available right now.");
            var cakeMessage = string.IsNullOrWhiteSpace(i.CakeMessage) ? null : i.CakeMessage.Trim();
            return new OrderPreviewLine(pastry.Id, pastry.Name, i.Quantity, pastry.Price, pastry.Price * i.Quantity, cakeMessage);
        }).ToList();
        var subtotal = lines.Sum(l => l.LineTotal);
        return new OrderPreview(request, lines, subtotal, _options.DeliveryFee, subtotal + _options.DeliveryFee);
    }

    /// <summary>The checks every new menu order goes through. Returns the local time and the ordered pastries.</summary>
    private async Task<(DateTime NowLocal, Dictionary<Guid, Pastry> Pastries)> CheckAsync(PlaceOrderRequest request, CancellationToken ct)
    {
        await placeValidator.ValidateAndThrowAsync(request, ct);

        var nowLocal = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, GetTimeZone());
        var today = DateOnly.FromDateTime(nowLocal);
        if (request.DeliveryDate < today)
            throw new DomainException("Delivery date can't be in the past.");

        if (request.Items.Any(i => !string.IsNullOrWhiteSpace(i.CakeMessage)))
        {
            var earliest = DateOnly.FromDateTime(nowLocal.AddHours(_options.CakeMessageNoticeHours));
            if (request.DeliveryDate < earliest)
                throw new DomainException(
                    $"Birthday cakes need at least {_options.CakeMessageNoticeHours} hours' notice. The earliest delivery date is {earliest:dd/MM/yyyy}.");
        }

        var ids = request.Items.Select(i => i.PastryId).Distinct().ToList();
        var found = (await pastries.GetByIdsAsync(ids, ct)).ToDictionary(p => p.Id);
        var missing = ids.Where(id => !found.ContainsKey(id)).ToList();
        if (missing.Count > 0) throw new NotFoundException("Pastry", string.Join(", ", missing));
        return (nowLocal, found);
    }

    private async Task<OrderDto> CreateAsync(PlaceOrderRequest request, Func<CancellationToken, Task<Guid>> resolveConsumer,
        Guid? handledByUserId, CancellationToken ct)
    {
        var (nowLocal, found) = await CheckAsync(request, ct);
        var consumerId = await resolveConsumer(ct);
        var order = new Order(await NewOrderCodeAsync(nowLocal, ct), consumerId, request.RecipientName,
            request.RecipientPhone, request.DeliveryAddress, request.District, request.DeliveryDate,
            request.DeliveryTimeSlot, request.Note, _options.DeliveryFee, request.PaymentMethod);

        foreach (var item in request.Items)
            order.AddItem(found[item.PastryId], item.Quantity, item.CakeMessage);
        if (handledByUserId is Guid userId) order.AssignHandler(userId);

        orders.Add(order);
        await unitOfWork.SaveChangesAsync(ct);
        return (await orders.GetWithItemsAsync(order.Id, ct))!.ToDto();
    }

    public async Task<IReadOnlyList<OrderDto>> LookupAsync(OrderLookupRequest request, CancellationToken ct = default)
    {
        await lookupValidator.ValidateAndThrowAsync(request, ct);
        var phone = new string(request.PhoneNumber.Where(c => char.IsDigit(c) || c == '+').ToArray());
        var consumer = await consumers.GetByPhoneAsync(phone, ct);
        if (consumer is null) return [];
        return (await orders.ListForConsumerWithItemsAsync(consumer.Id, ct)).Select(o => o.ToDto()).ToList();
    }

    public async Task<IReadOnlyList<OrderSummaryDto>> ListMineAsync(Guid consumerId, CancellationToken ct = default) =>
        (await orders.ListForConsumerAsync(consumerId, ct)).Select(o => o.ToSummaryDto()).ToList();

    public async Task<OrderDto> GetMineAsync(Guid consumerId, string orderCode, CancellationToken ct = default) =>
        (await GetOwnedAsync(consumerId, orderCode, ct)).ToDto();

    public async Task<OrderDto> CancelMineAsync(Guid consumerId, string orderCode, CancelOrderRequest request, CancellationToken ct = default)
    {
        var order = await GetOwnedAsync(consumerId, orderCode, ct);
        order.CancelByConsumer(request.Reason);
        await unitOfWork.SaveChangesAsync(ct);
        return order.ToDto();
    }

    public async Task<PagedResult<OrderSummaryDto>> SearchAsync(OrderSearchQuery query, CancellationToken ct = default)
    {
        await searchValidator.ValidateAndThrowAsync(query, ct);
        var (items, total) = await orders.SearchAsync(query.Status, query.DeliveryDate, query.Page, query.PageSize, ct);
        return new PagedResult<OrderSummaryDto>(items.Select(o => o.ToSummaryDto()).ToList(), query.Page, query.PageSize, total);
    }

    public async Task<OrderDto> GetAsync(Guid orderId, CancellationToken ct = default) =>
        (await LoadAsync(orderId, ct)).ToDto();

    public async Task<OrderDto> ChangeStatusAsync(Guid orderId, OrderStatus status, Guid byUserId, CancellationToken ct = default)
    {
        if (status == OrderStatus.Cancelled)
            throw new DomainException("Use the cancel endpoint to cancel an order.");
        var order = await LoadAsync(orderId, ct);
        order.ChangeStatus(status, byUserId);
        await unitOfWork.SaveChangesAsync(ct);
        return order.ToDto();
    }

    public async Task<OrderDto> ChangePaymentStatusAsync(Guid orderId, PaymentStatus status, Guid byUserId, CancellationToken ct = default)
    {
        var order = await LoadAsync(orderId, ct);
        order.SetPaymentStatus(status, byUserId);
        await unitOfWork.SaveChangesAsync(ct);
        return order.ToDto();
    }

    public async Task<OrderDto> UpdateAsync(Guid orderId, UpdateOrderRequest request, Guid byUserId, CancellationToken ct = default)
    {
        var order = await LoadAsync(orderId, ct);
        if (order.IsCustom)
            await customValidator.ValidateAndThrowAsync(request.ToCustomRequest(order.CustomRequest!), ct);
        else
            await placeValidator.ValidateAndThrowAsync(request.ToPlaceRequest(), ct);

        var nowLocal = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, GetTimeZone());
        if (request.DeliveryDate < DateOnly.FromDateTime(nowLocal) && request.DeliveryDate != order.DeliveryDate)
            throw new DomainException("Delivery date can't be in the past.");

        order.UpdateDetails(request.RecipientName, request.RecipientPhone, request.DeliveryAddress, request.District,
            request.DeliveryDate, request.DeliveryTimeSlot, request.Note, request.PaymentMethod, byUserId);
        if (order.IsCustom)
        {
            order.SetCustomQuote(request.CustomDesign, request.CustomImageUrl, request.CustomPrice);
        }
        else
        {
            var ids = request.Items.Select(i => i.PastryId).Distinct().ToList();
            var found = (await pastries.GetByIdsAsync(ids, ct)).ToDictionary(p => p.Id);
            var missing = ids.Where(id => !found.ContainsKey(id)).ToList();
            if (missing.Count > 0) throw new NotFoundException("Pastry", string.Join(", ", missing));
            order.ReplaceItems(request.Items.Select(i => (found[i.PastryId], i.Quantity, i.CakeMessage)).ToList());
        }
        order.SetPaymentStatus(request.PaymentStatus, byUserId);
        if (request.Status == OrderStatus.Cancelled) order.Cancel(null, byUserId);
        else order.ChangeStatus(request.Status, byUserId);

        await unitOfWork.SaveChangesAsync(ct);
        return (await orders.GetWithItemsAsync(order.Id, ct))!.ToDto();
    }

    public async Task DeleteAsync(Guid orderId, CancellationToken ct = default)
    {
        var order = await orders.GetWithItemsAsync(orderId, ct) ?? throw new NotFoundException("Order", orderId);
        orders.Remove(order);
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task<OrderDto> CancelAsync(Guid orderId, CancelOrderRequest request, Guid byUserId, CancellationToken ct = default)
    {
        var order = await LoadAsync(orderId, ct);
        order.Cancel(request.Reason, byUserId);
        await unitOfWork.SaveChangesAsync(ct);
        return order.ToDto();
    }

    private async Task<Order> LoadAsync(Guid orderId, CancellationToken ct) =>
        await orders.GetWithItemsAsync(orderId, ct) ?? throw new NotFoundException("Order", orderId);

    private async Task<Order> GetOwnedAsync(Guid consumerId, string orderCode, CancellationToken ct)
    {
        var order = await orders.GetByCodeWithItemsAsync(orderCode, ct);
        if (order is null || order.ConsumerId != consumerId) throw new NotFoundException("Order", orderCode);
        return order;
    }

    private async Task<string> NewOrderCodeAsync(DateTime nowLocal, CancellationToken ct)
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var suffix = string.Create(4, alphabet, (span, chars) =>
            {
                for (var i = 0; i < span.Length; i++) span[i] = chars[RandomNumberGenerator.GetInt32(chars.Length)];
            });
            var code = $"AMR-{nowLocal:yyMMdd}-{suffix}";
            if (!await orders.CodeExistsAsync(code, ct)) return code;
        }
        throw new DomainException("Could not create an order code. Please try again.");
    }

    private TimeZoneInfo GetTimeZone()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById(_options.TimeZone); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.CreateCustomTimeZone("UTC+7", TimeSpan.FromHours(7), "UTC+7", "UTC+7"); }
    }
}
