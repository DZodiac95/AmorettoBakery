using Amoretto.Application.Services;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace Amoretto.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);

        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IPastryService, PastryService>();
        services.AddScoped<IConsumerAuthService, ConsumerAuthService>();
        services.AddScoped<IStaffAuthService, StaffAuthService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IImageUploadService, ImageUploadService>();
        return services;
    }
}
