using Amoretto.Application.Abstractions;
using Amoretto.Application.Assistant;
using Amoretto.Domain.Repositories;
using Amoretto.Infrastructure.Assistant;
using Amoretto.Infrastructure.Configuration;
using Amoretto.Infrastructure.Persistence;
using Amoretto.Infrastructure.Repositories;
using Amoretto.Infrastructure.Security;
using Amoretto.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Amoretto.Infrastructure;

public static class ConnectionStringNames
{
    public const string AmorettoDb = "AmorettoDb";
}

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<ConnectionStringOptions>(configuration.GetSection(ConnectionStringOptions.SectionName));
        services.AddSingleton<IConnectionStringResolver, ConnectionStringResolver>();

        services.AddDbContext<AmorettoDbContext>((sp, options) =>
            options.UseSqlServer(
                sp.GetRequiredService<IConnectionStringResolver>().Resolve(ConnectionStringNames.AmorettoDb),
                sql => sql.EnableRetryOnFailure(maxRetryCount: 6, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null)));
        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<AmorettoDbContext>());

        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<IPastryRepository, PastryRepository>();
        services.AddScoped<IConsumerRepository, ConsumerRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IOrderRepository, OrderRepository>();

        services.Configure<JwtOptions>(configuration.GetSection("Jwt"));
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        services.Configure<ImageStorageOptions>(configuration.GetSection(ImageStorageOptions.SectionName));
        services.AddSingleton<IImageStorage, LocalImageStorage>();

        services.Configure<AssistantOptions>(configuration.GetSection(AssistantOptions.SectionName));
        services.AddSingleton<AnthropicClientProvider>();
        services.AddScoped<IAssistantService, ClaudeAssistantService>();

        services.Configure<CakeImageOptions>(configuration.GetSection(CakeImageOptions.SectionName));
        services.AddMemoryCache();
        services.AddSingleton<ICakeImageQuota, CakeImageQuota>();
        services.AddHttpClient<ICakeImageGenerator, AzureOpenAiCakeImageGenerator>(http => http.Timeout = TimeSpan.FromMinutes(2));
        return services;
    }
}
