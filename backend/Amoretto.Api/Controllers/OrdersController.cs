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
public class OrdersController(IOrderService orders, IImageUploadService images) : ControllerBase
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
        if (!IsOwnRequestImage(request.RequestImageUrl)) return RequestImageNotAllowed();
        var order = await orders.PlaceCustomAsync(User.GetAccountId(), request, ct);
        return CreatedAtAction(nameof(Get), new { orderCode = order.OrderCode }, order);
    }

    [HttpPost("custom/guest")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.GuestOrders)]
    public async Task<ActionResult<OrderDto>> PlaceCustomAsGuest(CustomOrderRequest request, CancellationToken ct)
    {
        if (!IsOwnRequestImage(request.RequestImageUrl)) return RequestImageNotAllowed();
        var order = await orders.PlaceCustomAsGuestAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, order);
    }

    /// <summary>Uploads a photo of the cake a customer wants. Returns its URL for the custom order's RequestImageUrl.</summary>
    [HttpPost("custom/images")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.CustomerUploads)]
    [RequestSizeLimit(ImageUploadService.MaxBytes + 64 * 1024)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ImageUploadResult>> UploadRequestImage(IFormFile? file, CancellationToken ct)
    {
        if (file is null) return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Request not allowed", detail: "Please choose an image to upload.");
        await using var stream = file.OpenReadStream();
        var path = await images.SaveCustomRequestImageAsync(stream, file.Length, ct);
        return Created(path, new ImageUploadResult($"{UploadBase}{path}"));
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

    private string UploadBase => $"{Request.Scheme}://{Request.Host}{Request.PathBase}";

    /// <summary>Only photos uploaded to this API can be attached, so staff never load images from other sites.</summary>
    private bool IsOwnRequestImage(string? url) =>
        string.IsNullOrEmpty(url) ||
        url.StartsWith($"{UploadBase}/uploads/{ImageUploadService.CustomRequestFolder}/", StringComparison.OrdinalIgnoreCase);

    private ObjectResult RequestImageNotAllowed() =>
        Problem(statusCode: StatusCodes.Status400BadRequest, title: "Request not allowed", detail: "Please upload the photo again.");
}
