using Amoretto.Api.Infrastructure;
using Amoretto.Application.Dtos;
using Amoretto.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Amoretto.Api.Controllers.Admin;

[ApiController]
[Route("api/admin/auth")]
public class AdminAuthController(IStaffAuthService auth) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<StaffAuthResponse>> Login(LoginRequest request, CancellationToken ct) =>
        Ok(await auth.LoginAsync(request, ct));

    [HttpGet("me")]
    [Authorize(Policy = Policies.Staff)]
    public async Task<ActionResult<StaffDto>> Me(CancellationToken ct) =>
        Ok(await auth.GetProfileAsync(User.GetAccountId(), ct));
}
