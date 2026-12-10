using Amoretto.Api.Infrastructure;
using Amoretto.Application.Dtos;
using Amoretto.Application.Services;
using Amoretto.Domain.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Amoretto.Api.Controllers;

[ApiController]
[Route("api/categories")]
public class CategoriesController(ICategoryService categories) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CategoryDto>>> List(CancellationToken ct) =>
        Ok(await categories.ListAsync(ct));

    [HttpPost]
    [Authorize(Policy = PermissionCodes.CategoriesManage)]
    public async Task<ActionResult<CategoryDto>> Create(CategoryRequest request, CancellationToken ct)
    {
        var created = await categories.CreateAsync(request, ct);
        return CreatedAtAction(nameof(List), created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = PermissionCodes.CategoriesManage)]
    public async Task<ActionResult<CategoryDto>> Update(Guid id, CategoryRequest request, CancellationToken ct) =>
        Ok(await categories.UpdateAsync(id, request, ct));

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = PermissionCodes.CategoriesManage)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await categories.DeleteAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/pastries")]
public class PastriesController(IPastryService pastries, IImageUploadService images, IAuthorizationService authorization) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PastryDto>>> List([FromQuery] PastryQuery query, CancellationToken ct)
    {
        var includeUnavailable = query.IncludeUnavailable && await CanViewAllAsync();
        return Ok(await pastries.ListAsync(query with { IncludeUnavailable = includeUnavailable }, ct));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<PastryDto>> Get(Guid id, CancellationToken ct) =>
        Ok(await pastries.GetAsync(id, await CanViewAllAsync(), ct));

    [HttpPost]
    [Authorize(Policy = PermissionCodes.PastriesCreate)]
    public async Task<ActionResult<PastryDto>> Create(PastryRequest request, CancellationToken ct)
    {
        var created = await pastries.CreateAsync(request, User.GetAccountId(), ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPost("images")]
    [Authorize(Policy = PermissionCodes.PastriesCreate)]
    [RequestSizeLimit(ImageUploadService.MaxBytes + 64 * 1024)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ImageUploadResult>> UploadImage(IFormFile? file, CancellationToken ct)
    {
        if (file is null) return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Request not allowed", detail: "Please choose an image to upload.");
        await using var stream = file.OpenReadStream();
        var path = await images.SavePastryImageAsync(stream, file.Length, ct);
        return Created(path, new ImageUploadResult($"{Request.Scheme}://{Request.Host}{Request.PathBase}{path}"));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = PermissionCodes.PastriesUpdate)]
    public async Task<ActionResult<PastryDto>> Update(Guid id, PastryRequest request, CancellationToken ct) =>
        Ok(await pastries.UpdateAsync(id, request, User.GetAccountId(), ct));

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = PermissionCodes.PastriesDelete)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await pastries.DeleteAsync(id, ct);
        return NoContent();
    }

    private async Task<bool> CanViewAllAsync() =>
        (await authorization.AuthorizeAsync(User, PermissionCodes.PastriesView)).Succeeded;
}

public record ImageUploadResult(string Url);
