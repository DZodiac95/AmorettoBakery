using System.Security.Claims;
using System.Text;
using Amoretto.Application.Abstractions;
using Amoretto.Domain.Authorization;
using Amoretto.Domain.Entities;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Amoretto.Infrastructure.Security;

public class JwtOptions
{
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public int ExpiresMinutes { get; set; } = 120;
}

public static class AmorettoClaims
{
    public const string AccountType = "account_type";
    public const string Permission = "perm";
}

internal class JwtTokenService(IOptions<JwtOptions> options) : ITokenService
{
    private readonly JwtOptions _options = options.Value;
    private readonly JsonWebTokenHandler _handler = new();

    public AccessToken CreateForConsumer(Consumer consumer) =>
        Create(BaseClaims(consumer, AccountTypes.Consumer));

    public AccessToken CreateForStaff(User user, IEnumerable<string> roles, IEnumerable<string> permissions)
    {
        var claims = BaseClaims(user, AccountTypes.Staff);
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        claims.AddRange(permissions.Select(p => new Claim(AmorettoClaims.Permission, p)));
        return Create(claims);
    }

    private static List<Claim> BaseClaims(Account account, string accountType)
    {
        List<Claim> claims =
        [
            new(JwtRegisteredClaimNames.Sub, account.Id.ToString()),
            new(JwtRegisteredClaimNames.UniqueName, account.Username),
            new(ClaimTypes.Name, account.FullName),
            new(AmorettoClaims.AccountType, accountType),
        ];
        if (account.Email is not null) claims.Add(new(JwtRegisteredClaimNames.Email, account.Email));
        return claims;
    }

    private AccessToken Create(IEnumerable<Claim> claims)
    {
        var expires = DateTime.UtcNow.AddMinutes(_options.ExpiresMinutes);
        var token = _handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            Subject = new ClaimsIdentity(claims),
            Expires = expires,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key)), SecurityAlgorithms.HmacSha256),
        });
        return new AccessToken(token, expires);
    }
}
