using Amoretto.Api.Infrastructure;
using Amoretto.Application.Dtos;
using Amoretto.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Amoretto.Api.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize(Policy = Policies.Consumer)]
public class OrdersController(IOrderService orders) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<OrderDto>> Place(PlaceOrderRequest request, CancellationToken ct)
    {
        var order = await orders.PlaceAsync(User.GetAccountId(), request, ct);
        return CreatedAtAction(nameof(Get), new { orderCode = order.OrderCode }, order);
    }

    [HttpPost("guest")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.GuestOrders)]
    public async Task<ActionResult<OrderDto>> PlaceAsGuest(PlaceOrderRequest request, CancellationToken ct)
    {
        var order = await orders.PlaceAsGuestAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, order);
    }

    [HttpPost("custom")]
    public async Task<ActionResult<OrderDto>> PlaceCustom(CustomOrderRequest request, CancellationToken ct)
    {
        var order = await orders.PlaceCustomAsync(User.GetAccountId(), request, ct);
        return CreatedAtAction(nameof(Get), new { orderCode = order.OrderCode }, order);
    }

    [HttpPost("custom/guest")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.GuestOrders)]
    public async Task<ActionResult<OrderDto>> PlaceCustomAsGuest(CustomOrderRequest request, CancellationToken ct)
    {
        var order = await orders.PlaceCustomAsGuestAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, order);
    }

    [HttpPost("lookup")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.OrderLookup)]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> Lookup(OrderLookupRequest request, CancellationToken ct) =>
        Ok(await orders.LookupAsync(request, ct));

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<OrderSummaryDto>>> ListMine(CancellationToken ct) =>
        Ok(await orders.ListMineAsync(User.GetAccountId(), ct));

    [HttpGet("{orderCode}")]
    public async Task<ActionResult<OrderDto>> Get(string orderCode, CancellationToken ct) =>
        Ok(await orders.GetMineAsync(User.GetAccountId(), orderCode, ct));

    [HttpPost("{orderCode}/cancel")]
    public async Task<ActionResult<OrderDto>> Cancel(string orderCode, CancelOrderRequest request, CancellationToken ct) =>
        Ok(await orders.CancelMineAsync(User.GetAccountId(), orderCode, request, ct));
}
