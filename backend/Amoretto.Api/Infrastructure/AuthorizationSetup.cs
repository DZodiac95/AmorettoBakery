using Amoretto.Domain.Authorization;
using Amoretto.Infrastructure.Security;

namespace Amoretto.Api.Infrastructure;

public static class Policies
{
    public const string Consumer = "consumer";

    public const string Staff = "staff";
}

public static class AuthorizationSetup
{
    public static IServiceCollection AddAmorettoAuthorization(this IServiceCollection services)
    {
        var builder = services.AddAuthorizationBuilder()
            .AddPolicy(Policies.Consumer, p => p.RequireClaim(AmorettoClaims.AccountType, AccountTypes.Consumer))
            .AddPolicy(Policies.Staff, p => p.RequireClaim(AmorettoClaims.AccountType, AccountTypes.Staff));

        foreach (var code in PermissionCodes.All)
        {
            builder.AddPolicy(code, p => p
                .RequireClaim(AmorettoClaims.AccountType, AccountTypes.Staff)
                .RequireClaim(AmorettoClaims.Permission, code));
        }

        return services;
    }
}
