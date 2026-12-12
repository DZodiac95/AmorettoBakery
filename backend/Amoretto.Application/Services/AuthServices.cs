using Amoretto.Application.Abstractions;
using Amoretto.Application.Dtos;
using Amoretto.Application.Mapping;
using Amoretto.Domain.Entities;
using Amoretto.Domain.Exceptions;
using Amoretto.Domain.Repositories;
using FluentValidation;

namespace Amoretto.Application.Services;

public interface IConsumerAuthService
{
    Task<ConsumerAuthResponse> RegisterAsync(RegisterConsumerRequest request, CancellationToken ct = default);
    Task<ConsumerAuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<ConsumerDto> GetProfileAsync(Guid consumerId, CancellationToken ct = default);
}

public class ConsumerAuthService(
    IConsumerRepository consumers,
    IUserRepository staff,
    IUnitOfWork unitOfWork,
    IPasswordHasher hasher,
    ITokenService tokens,
    IValidator<RegisterConsumerRequest> registerValidator,
    IValidator<LoginRequest> loginValidator) : IConsumerAuthService
{
    public async Task<ConsumerAuthResponse> RegisterAsync(RegisterConsumerRequest request, CancellationToken ct = default)
    {
        await registerValidator.ValidateAndThrowAsync(request, ct);

        var username = Account.Normalize(request.Username);
        if (await consumers.UsernameExistsAsync(username, ct) || await staff.UsernameOrEmailExistsAsync(username, ct))
            throw new ConflictException("This username is already taken.");
        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var email = Account.Normalize(request.Email);
            if (await consumers.EmailExistsAsync(email, ct) || await staff.UsernameOrEmailExistsAsync(email, ct))
                throw new ConflictException("An account with this email already exists.");
        }

        var consumer = new Consumer(request.Username, request.FullName, request.Email, request.PhoneNumber);
        consumer.SetPasswordHash(hasher.Hash(request.Password));
        consumer.RecordLogin();
        consumers.Add(consumer);
        await unitOfWork.SaveChangesAsync(ct);

        var token = tokens.CreateForConsumer(consumer);
        return new ConsumerAuthResponse(token.Token, token.ExpiresAt, consumer.ToDto());
    }

    public async Task<ConsumerAuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        await loginValidator.ValidateAndThrowAsync(request, ct);

        var consumer = await consumers.GetByUsernameOrEmailAsync(Account.Normalize(request.Login), ct);
        if (consumer is null || !consumer.IsActive) throw new AuthenticationFailedException();

        var check = hasher.Verify(consumer.PasswordHash, request.Password);
        if (check == PasswordCheck.Failed) throw new AuthenticationFailedException();
        if (check == PasswordCheck.SuccessRehashNeeded) consumer.SetPasswordHash(hasher.Hash(request.Password));

        consumer.RecordLogin();
        await unitOfWork.SaveChangesAsync(ct);

        var token = tokens.CreateForConsumer(consumer);
        return new ConsumerAuthResponse(token.Token, token.ExpiresAt, consumer.ToDto());
    }

    public async Task<ConsumerDto> GetProfileAsync(Guid consumerId, CancellationToken ct = default)
    {
        var consumer = await consumers.GetByIdAsync(consumerId, ct) ?? throw new NotFoundException("Consumer", consumerId);
        return consumer.ToDto();
    }
}

public interface IStaffAuthService
{
    Task<StaffAuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<StaffDto> GetProfileAsync(Guid userId, CancellationToken ct = default);
}

public class StaffAuthService(
    IUserRepository users,
    IUnitOfWork unitOfWork,
    IPasswordHasher hasher,
    ITokenService tokens,
    IValidator<LoginRequest> loginValidator) : IStaffAuthService
{
    public async Task<StaffAuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        await loginValidator.ValidateAndThrowAsync(request, ct);

        var user = await users.GetByUsernameOrEmailWithPermissionsAsync(Account.Normalize(request.Login), ct);
        if (user is null || !user.IsActive) throw new AuthenticationFailedException();

        var check = hasher.Verify(user.PasswordHash, request.Password);
        if (check == PasswordCheck.Failed) throw new AuthenticationFailedException();
        if (check == PasswordCheck.SuccessRehashNeeded) user.SetPasswordHash(hasher.Hash(request.Password));

        user.RecordLogin();
        await unitOfWork.SaveChangesAsync(ct);

        var roles = user.UserRoles.Select(ur => ur.Role!.Name).ToList();
        var permissions = user.GetPermissionCodes();
        var token = tokens.CreateForStaff(user, roles, permissions);
        return new StaffAuthResponse(token.Token, token.ExpiresAt, user.ToDto(roles, permissions));
    }

    public async Task<StaffDto> GetProfileAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await users.GetWithPermissionsAsync(userId, ct) ?? throw new NotFoundException("User", userId);
        return user.ToDto(user.UserRoles.Select(ur => ur.Role!.Name).ToList(), user.GetPermissionCodes());
    }
}
