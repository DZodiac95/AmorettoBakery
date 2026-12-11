# To do

- [x] **Security warning in the backend build (high severity):** the package `Microsoft.Bcl.Cryptography` 10.0.2 (pulled in by the JWT login package) had a known vulnerability (GHSA-jhxf-6qff-p2jg). Fixed 11/12/2026 by adding a direct reference to version 10.0.16 in `Amoretto.Api.csproj`; `dotnet list package --vulnerable --include-transitive` now reports no vulnerable packages.
