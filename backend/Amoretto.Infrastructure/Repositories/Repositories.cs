using Amoretto.Domain.Entities;
using Amoretto.Domain.Enums;
using Amoretto.Domain.Repositories;
using Amoretto.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Amoretto.Infrastructure.Repositories;

internal abstract class Repository<T>(AmorettoDbContext db) : IRepository<T> where T : class
{
    protected readonly AmorettoDbContext Db = db;

    public virtual async Task<T?> GetByIdAsync(Guid id, CancellationToken ct = default) => await Db.Set<T>().FindAsync([id], ct);
    public void Add(T entity) => Db.Set<T>().Add(entity);
    public void Remove(T entity) => Db.Set<T>().Remove(entity);
}

internal class CategoryRepository(AmorettoDbContext db) : Repository<Category>(db), ICategoryRepository
{
    public async Task<IReadOnlyList<Category>> ListAsync(CancellationToken ct = default) =>
        await Db.Categories.AsNoTracking().OrderBy(c => c.SortOrder).ThenBy(c => c.Name).ToListAsync(ct);

    public Task<bool> ExistsAsync(Guid id, CancellationToken ct = default) => Db.Categories.AnyAsync(c => c.Id == id, ct);

    public Task<bool> SlugExistsAsync(string slug, Guid? excludeId = null, CancellationToken ct = default) =>
        Db.Categories.AnyAsync(c => c.Slug == slug && c.Id != excludeId, ct);

    public Task<bool> HasPastriesAsync(Guid id, CancellationToken ct = default) => Db.Pastries.AnyAsync(p => p.CategoryId == id, ct);
}

internal class PastryRepository(AmorettoDbContext db) : Repository<Pastry>(db), IPastryRepository
{
    public async Task<IReadOnlyList<Pastry>> ListAsync(string? categorySlug, bool? featured, bool includeUnavailable, CancellationToken ct = default)
    {
        var query = Db.Pastries.AsNoTracking().Include(p => p.Category).AsQueryable();
        if (!includeUnavailable) query = query.Where(p => p.IsAvailable);
        if (!string.IsNullOrWhiteSpace(categorySlug)) query = query.Where(p => p.Category!.Slug == categorySlug);
        if (featured is not null) query = query.Where(p => p.IsFeatured == featured);
        return await query.OrderBy(p => p.Category!.SortOrder).ThenBy(p => p.Name).ToListAsync(ct);
    }

    public Task<Pastry?> GetWithCategoryAsync(Guid id, CancellationToken ct = default) =>
        Db.Pastries.Include(p => p.Category).FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<IReadOnlyList<Pastry>> GetByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default)
    {
        var list = ids.ToList();
        return await Db.Pastries.Where(p => list.Contains(p.Id)).ToListAsync(ct);
    }

    public Task<bool> SlugExistsAsync(string slug, Guid? excludeId = null, CancellationToken ct = default) =>
        Db.Pastries.AnyAsync(p => p.Slug == slug && p.Id != excludeId, ct);

    public Task<bool> IsUsedInOrdersAsync(Guid id, CancellationToken ct = default) => Db.OrderItems.AnyAsync(i => i.PastryId == id, ct);
}

internal class ConsumerRepository(AmorettoDbContext db) : Repository<Consumer>(db), IConsumerRepository
{
    public Task<Consumer?> GetByUsernameOrEmailAsync(string usernameOrEmail, CancellationToken ct = default) =>
        Db.Consumers.FirstOrDefaultAsync(c => c.Username == usernameOrEmail || c.Email == usernameOrEmail, ct);

    public Task<bool> UsernameExistsAsync(string username, CancellationToken ct = default) => Db.Consumers.AnyAsync(c => c.Username == username, ct);
    public Task<bool> EmailExistsAsync(string email, CancellationToken ct = default) => Db.Consumers.AnyAsync(c => c.Email == email, ct);

    public Task<Consumer?> GetByPhoneAsync(string phoneNumber, CancellationToken ct = default) =>
        Db.Consumers.OrderBy(c => c.CreatedAt).FirstOrDefaultAsync(c => c.PhoneNumber!.Replace(" ", "") == phoneNumber, ct);
}

internal class UserRepository(AmorettoDbContext db) : Repository<User>(db), IUserRepository
{
    private IQueryable<User> WithPermissions() =>
        Db.Users
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role!)
                .ThenInclude(r => r.RolePermissions).ThenInclude(rp => rp.Permission)
            .AsSplitQuery();

    public Task<User?> GetWithPermissionsAsync(Guid id, CancellationToken ct = default) =>
        WithPermissions().FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task<User?> GetByUsernameOrEmailWithPermissionsAsync(string usernameOrEmail, CancellationToken ct = default) =>
        WithPermissions().FirstOrDefaultAsync(u => u.Username == usernameOrEmail || u.Email == usernameOrEmail, ct);

    public Task<bool> UsernameOrEmailExistsAsync(string usernameOrEmail, CancellationToken ct = default) =>
        Db.Users.AnyAsync(u => u.Username == usernameOrEmail || u.Email == usernameOrEmail, ct);
}

internal class OrderRepository(AmorettoDbContext db) : Repository<Order>(db), IOrderRepository
{
    public Task<Order?> GetWithItemsAsync(Guid id, CancellationToken ct = default) =>
        Db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == id, ct);

    public Task<Order?> GetByCodeWithItemsAsync(string orderCode, CancellationToken ct = default) =>
        Db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.OrderCode == orderCode, ct);

    public async Task<IReadOnlyList<Order>> ListForConsumerAsync(Guid consumerId, CancellationToken ct = default) =>
        await Db.Orders.AsNoTracking().Where(o => o.ConsumerId == consumerId).OrderByDescending(o => o.CreatedAt).ToListAsync(ct);

    public async Task<IReadOnlyList<Order>> ListForConsumerWithItemsAsync(Guid consumerId, CancellationToken ct = default) =>
        await Db.Orders.AsNoTracking().Include(o => o.Items)
            .Where(o => o.ConsumerId == consumerId).OrderByDescending(o => o.CreatedAt).ToListAsync(ct);

    public async Task<(IReadOnlyList<Order> Items, int Total)> SearchAsync(OrderStatus? status, DateOnly? deliveryDate,
        int page, int pageSize, CancellationToken ct = default)
    {
        var query = Db.Orders.AsNoTracking().AsQueryable();
        if (status is not null) query = query.Where(o => o.Status == status);
        if (deliveryDate is not null) query = query.Where(o => o.DeliveryDate == deliveryDate);

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderBy(o => o.DeliveryDate).ThenBy(o => o.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync(ct);
        return (items, total);
    }

    public Task<bool> CodeExistsAsync(string orderCode, CancellationToken ct = default) => Db.Orders.AnyAsync(o => o.OrderCode == orderCode, ct);
}
