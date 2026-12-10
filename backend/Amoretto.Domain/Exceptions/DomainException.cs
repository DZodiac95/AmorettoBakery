namespace Amoretto.Domain.Exceptions;

public class DomainException(string message) : Exception(message);

public class NotFoundException(string entity, object key)
    : DomainException($"{entity} '{key}' was not found.");

public class ConflictException(string message) : DomainException(message);

public class AuthenticationFailedException(string message = "Invalid username or password.") : DomainException(message);

public class InvalidOrderStatusTransitionException(Enums.OrderStatus from, Enums.OrderStatus to)
    : DomainException($"An order cannot change from {from} to {to}.");
