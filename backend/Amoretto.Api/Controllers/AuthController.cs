using Amoretto.Api.Infrastructure;
using Amoretto.Application.Dtos;
using Amoretto.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Amoretto.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(IConsumerAuthService auth) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<ConsumerAuthResponse>> Register(RegisterConsumerRequest request, CancellationToken ct) =>
        Ok(await auth.RegisterAsync(request, ct));

    [HttpPost("login")]
    public async Task<ActionResult<ConsumerAuthResponse>> Login(LoginRequest request, CancellationToken ct) =>
        Ok(await auth.LoginAsync(request, ct));

    [HttpGet("me")]
    [Authorize(Policy = Policies.Consumer)]
    public async Task<ActionResult<ConsumerDto>> Me(CancellationToken ct) =>
        Ok(await auth.GetProfileAsync(User.GetAccountId(), ct));
}
