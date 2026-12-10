namespace Amoretto.Application.Dtos;

public record RegisterConsumerRequest(string Username, string FullName, string? Email, string PhoneNumber, string Password);

public record LoginRequest(string Login, string Password);

public record ConsumerDto(Guid Id, string Username, string FullName, string? Email, string PhoneNumber);

public record StaffDto(Guid Id, string Username, string FullName, string? Email, IReadOnlyCollection<string> Roles, IReadOnlyCollection<string> Permissions);

public record ConsumerAuthResponse(string Token, DateTime ExpiresAt, ConsumerDto Consumer);

public record StaffAuthResponse(string Token, DateTime ExpiresAt, StaffDto User);
