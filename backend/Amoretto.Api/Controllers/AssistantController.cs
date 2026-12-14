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
    public async Task<ActionResult<AssistantChatResponse>> Chat(AssistantChatRequest request, CancellationToken ct) =>
        Ok(await assistant.ChatAsync(request, ct));
}
