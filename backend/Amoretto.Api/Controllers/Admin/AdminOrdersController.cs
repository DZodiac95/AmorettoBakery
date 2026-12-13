using Amoretto.Api.Infrastructure;
using Amoretto.Application.Common;
using Amoretto.Application.Dtos;
using Amoretto.Application.Services;
using Amoretto.Domain.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Amoretto.Api.Controllers.Admin;

[ApiController]
[Route("api/admin/orders")]
public class AdminOrdersController(IOrderService orders, IImageUploadService images) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = PermissionCodes.OrdersView)]
    public async Task<ActionResult<PagedResult<OrderSummaryDto>>> Search([FromQuery] OrderSearchQuery query, CancellationToken ct) =>
        Ok(await orders.SearchAsync(query, ct));

    [HttpPost]
    [Authorize(Policy = PermissionCodes.OrdersCreate)]
    public async Task<ActionResult<OrderDto>> Create(PlaceOrderRequest request, CancellationToken ct)
    {
        var order = await orders.CreateForCustomerAsync(request, User.GetAccountId(), ct);
        return CreatedAtAction(nameof(Get), new { id = order.Id }, order);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = PermissionCodes.OrdersView)]
    public async Task<ActionResult<OrderDto>> Get(Guid id, CancellationToken ct) =>
        Ok(await orders.GetAsync(id, ct));

    [HttpPut("{id:guid}")]
    [Authorize(Policy = PermissionCodes.OrdersUpdate)]
    public async Task<ActionResult<OrderDto>> Update(Guid id, UpdateOrderRequest request, CancellationToken ct) =>
        Ok(await orders.UpdateAsync(id, request, User.GetAccountId(), ct));

    [HttpPatch("{id:guid}/status")]
    [Authorize(Policy = PermissionCodes.OrdersUpdate)]
    public async Task<ActionResult<OrderDto>> ChangeStatus(Guid id, UpdateOrderStatusRequest request, CancellationToken ct) =>
        Ok(await orders.ChangeStatusAsync(id, request.Status, User.GetAccountId(), ct));

    [HttpPatch("{id:guid}/payment-status")]
    [Authorize(Policy = PermissionCodes.OrdersUpdate)]
    public async Task<ActionResult<OrderDto>> ChangePaymentStatus(Guid id, UpdatePaymentStatusRequest request, CancellationToken ct) =>
        Ok(await orders.ChangePaymentStatusAsync(id, request.PaymentStatus, User.GetAccountId(), ct));

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Policy = PermissionCodes.OrdersCancel)]
    public async Task<ActionResult<OrderDto>> Cancel(Guid id, CancelOrderRequest request, CancellationToken ct) =>
        Ok(await orders.CancelAsync(id, request, User.GetAccountId(), ct));

    /// <summary>Uploads a photo of how a custom cake will look. Returns its URL for the order's CustomImageUrl.</summary>
    [HttpPost("images")]
    [Authorize(Policy = PermissionCodes.OrdersUpdate)]
    [RequestSizeLimit(ImageUploadService.MaxBytes + 64 * 1024)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ImageUploadResult>> UploadImage(IFormFile? file, CancellationToken ct)
    {
        if (file is null) return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Request not allowed", detail: "Please choose an image to upload.");
        await using var stream = file.OpenReadStream();
        var path = await images.SaveCustomCakeImageAsync(stream, file.Length, ct);
        return Created(path, new ImageUploadResult($"{Request.Scheme}://{Request.Host}{Request.PathBase}{path}"));
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = PermissionCodes.OrdersDelete)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await orders.DeleteAsync(id, ct);
        return NoContent();
    }
}
