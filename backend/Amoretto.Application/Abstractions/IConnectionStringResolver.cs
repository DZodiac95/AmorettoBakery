namespace Amoretto.Application.Abstractions;

public interface IConnectionStringResolver
{
    string Resolve(string name);
}
