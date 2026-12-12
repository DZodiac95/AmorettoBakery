using Amoretto.Domain.Entities;
using Amoretto.Domain.Enums;

namespace Amoretto.Domain.Repositories;

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}

public interface IRepository<T> where T : class
{
    Task<T?> GetByIdAsync(Guid id, CancellationToken ct = default);
    void Add(T entity);
    void Remove(T entity);
}

public interface ICategoryRepository : IRepository<Category>
{
    Task<IReadOnlyList<Category>> ListAsync(CancellationToken ct = default);
    Task<bool> ExistsAsync(Guid id, CancellationToken ct = default);
    Task<bool> SlugExistsAsync(string slug, Guid? excludeId = null, CancellationToken ct = default);
    Task<bool> HasPastriesAsync(Guid id, CancellationToken ct = default);
}

public interface IPastryRepository : IRepository<Pastry>
{
    Task<IReadOnlyList<Pastry>> ListAsync(string? categorySlug, bool? featured, bool includeUnavailable, CancellationToken ct = default);
    Task<Pastry?> GetWithCategoryAsync(Guid id, CancellationToken ct = default);
    Task<IReadOnlyList<Pastry>> GetByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default);
    Task<bool> SlugExistsAsync(string slug, Guid? excludeId = null, CancellationToken ct = default);
    Task<bool> IsUsedInOrdersAsync(Guid id, CancellationToken ct = default);
}

public interface IConsumerRepository : IRepository<Consumer>
{
    Task<Consumer?> GetByUsernameOrEmailAsync(string usernameOrEmail, CancellationToken ct = default);
    Task<bool> UsernameExistsAsync(string username, CancellationToken ct = default);
    Task<bool> EmailExistsAsync(string email, CancellationToken ct = default);
    Task<Consumer?> GetByPhoneAsync(string phoneNumber, CancellationToken ct = default);
}

public interface IUserRepository : IRepository<User>
{
    Task<User?> GetWithPermissionsAsync(Guid id, CancellationToken ct = default);
    Task<User?> GetByUsernameOrEmailWithPermissionsAsync(string usernameOrEmail, CancellationToken ct = default);
    Task<bool> UsernameOrEmailExistsAsync(string usernameOrEmail, CancellationToken ct = default);
}

public interface IOrderRepository : IRepository<Order>
{
    Task<Order?> GetWithItemsAsync(Guid id, CancellationToken ct = default);
    Task<Order?> GetByCodeWithItemsAsync(string orderCode, CancellationToken ct = default);
    Task<IReadOnlyList<Order>> ListForConsumerAsync(Guid consumerId, CancellationToken ct = default);
    Task<IReadOnlyList<Order>> ListForConsumerWithItemsAsync(Guid consumerId, CancellationToken ct = default);
    Task<(IReadOnlyList<Order> Items, int Total)> SearchAsync(OrderStatus? status, DateOnly? deliveryDate,
        int page, int pageSize, CancellationToken ct = default);
    Task<bool> CodeExistsAsync(string orderCode, CancellationToken ct = default);
}
