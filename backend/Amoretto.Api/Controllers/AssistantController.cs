using Amoretto.Api.Infrastructure;
using Amoretto.Application.Assistant;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Amoretto.Api.Controllers;

/// <summary>The website's chat assistant. Anyone can use it, so it is rate limited per device.</summary>
[ApiController]
[Route("api/assistant")]
public class AssistantController(IAssistantService assistant) : ControllerBase
{
    [HttpPost("chat")]
    [EnableRateLimiting(RateLimits.Assistant)]
    public async Task<ActionResult<AssistantChatResponse>> Chat(AssistantChatRequest request, CancellationToken ct)
    {
        var response = await assistant.ChatAsync(request, HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown", ct);
        // Cake pictures are saved as paths; the website needs the full URL, the same form as uploaded photos.
        if (response.CakePreview is { } cake)
            response = response with { CakePreview = cake with { ImageUrl = $"{Request.Scheme}://{Request.Host}{Request.PathBase}{cake.ImageUrl}" } };
        return Ok(response);
    }
}
