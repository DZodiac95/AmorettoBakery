using Amoretto.Domain.Entities;

namespace Amoretto.Application.Abstractions;

public record AccessToken(string Token, DateTime ExpiresAt);

public interface ITokenService
{
    AccessToken CreateForConsumer(Consumer consumer);

    AccessToken CreateForStaff(User user, IEnumerable<string> roles, IEnumerable<string> permissions);
}
