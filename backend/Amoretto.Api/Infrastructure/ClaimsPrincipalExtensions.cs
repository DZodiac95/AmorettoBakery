using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Amoretto.Api.Infrastructure;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetAccountId(this ClaimsPrincipal principal)
    {
        var value = principal.FindFirstValue(JwtRegisteredClaimNames.Sub);
        return Guid.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException();
    }
}
