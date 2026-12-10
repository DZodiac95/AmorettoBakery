using Amoretto.Application.Common;
using Amoretto.Application.Dtos;
using Amoretto.Application.Mapping;
using Amoretto.Domain.Entities;
using Amoretto.Domain.Exceptions;
using Amoretto.Domain.Repositories;
using FluentValidation;

namespace Amoretto.Application.Services;

public interface ICategoryService
{
    Task<IReadOnlyList<CategoryDto>> ListAsync(CancellationToken ct = default);
    Task<CategoryDto> CreateAsync(CategoryRequest request, CancellationToken ct = default);
    Task<CategoryDto> UpdateAsync(Guid id, CategoryRequest request, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}

public class CategoryService(
    ICategoryRepository categories,
    IUnitOfWork unitOfWork,
    IValidator<CategoryRequest> validator) : ICategoryService
{
    public async Task<IReadOnlyList<CategoryDto>> ListAsync(CancellationToken ct = default) =>
        (await categories.ListAsync(ct)).Select(c => c.ToDto()).ToList();

    public async Task<CategoryDto> CreateAsync(CategoryRequest request, CancellationToken ct = default)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        var slug = Slug.From(request.Name);
        if (await categories.SlugExistsAsync(slug, ct: ct))
            throw new ConflictException($"A category called '{request.Name}' already exists.");

        var category = new Category(request.Name, slug, request.SortOrder);
        categories.Add(category);
        await unitOfWork.SaveChangesAsync(ct);
        return category.ToDto();
    }

    public async Task<CategoryDto> UpdateAsync(Guid id, CategoryRequest request, CancellationToken ct = default)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        var category = await categories.GetByIdAsync(id, ct) ?? throw new NotFoundException("Category", id);
        category.Update(request.Name, request.SortOrder);
        await unitOfWork.SaveChangesAsync(ct);
        return category.ToDto();
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var category = await categories.GetByIdAsync(id, ct) ?? throw new NotFoundException("Category", id);
        if (await categories.HasPastriesAsync(id, ct))
            throw new DomainException("Move or delete the pastries in this category first.");
        categories.Remove(category);
        await unitOfWork.SaveChangesAsync(ct);
    }
}

public interface IPastryService
{
    Task<IReadOnlyList<PastryDto>> ListAsync(PastryQuery query, CancellationToken ct = default);
    Task<PastryDto> GetAsync(Guid id, bool includeUnavailable, CancellationToken ct = default);
    Task<PastryDto> CreateAsync(PastryRequest request, Guid byUserId, CancellationToken ct = default);
    Task<PastryDto> UpdateAsync(Guid id, PastryRequest request, Guid byUserId, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}

public class PastryService(
    IPastryRepository pastries,
    ICategoryRepository categories,
    IUnitOfWork unitOfWork,
    IValidator<PastryRequest> validator) : IPastryService
{
    public async Task<IReadOnlyList<PastryDto>> ListAsync(PastryQuery query, CancellationToken ct = default) =>
        (await pastries.ListAsync(query.Category, query.Featured, query.IncludeUnavailable, ct))
            .Select(p => p.ToDto()).ToList();

    public async Task<PastryDto> GetAsync(Guid id, bool includeUnavailable, CancellationToken ct = default)
    {
        var pastry = await pastries.GetWithCategoryAsync(id, ct);
        if (pastry is null || (!pastry.IsAvailable && !includeUnavailable)) throw new NotFoundException("Pastry", id);
        return pastry.ToDto();
    }

    public async Task<PastryDto> CreateAsync(PastryRequest request, Guid byUserId, CancellationToken ct = default)
    {
        await ValidateAsync(request, null, ct);
        var pastry = new Pastry(request.CategoryId, request.Name, Slug.From(request.Name), request.Description,
            request.Price, request.ImageUrl, request.IsFeatured, request.IsAvailable, byUserId);

        pastries.Add(pastry);
        await unitOfWork.SaveChangesAsync(ct);
        return (await pastries.GetWithCategoryAsync(pastry.Id, ct))!.ToDto();
    }

    public async Task<PastryDto> UpdateAsync(Guid id, PastryRequest request, Guid byUserId, CancellationToken ct = default)
    {
        var pastry = await pastries.GetWithCategoryAsync(id, ct) ?? throw new NotFoundException("Pastry", id);
        await ValidateAsync(request, id, ct);

        pastry.Update(request.CategoryId, request.Name, Slug.From(request.Name), request.Description,
            request.Price, request.ImageUrl, request.IsFeatured, request.IsAvailable, byUserId);
        await unitOfWork.SaveChangesAsync(ct);
        return (await pastries.GetWithCategoryAsync(id, ct))!.ToDto();
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var pastry = await pastries.GetByIdAsync(id, ct) ?? throw new NotFoundException("Pastry", id);
        if (await pastries.IsUsedInOrdersAsync(id, ct))
            throw new DomainException("This pastry is in past orders, so it can't be deleted. Mark it as unavailable instead.");
        pastries.Remove(pastry);
        await unitOfWork.SaveChangesAsync(ct);
    }

    private async Task ValidateAsync(PastryRequest request, Guid? id, CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        if (!await categories.ExistsAsync(request.CategoryId, ct))
            throw new NotFoundException("Category", request.CategoryId);
        if (await pastries.SlugExistsAsync(Slug.From(request.Name), id, ct))
            throw new ConflictException($"A pastry called '{request.Name}' already exists.");
    }
}
