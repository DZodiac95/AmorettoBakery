namespace Amoretto.Domain.Authorization;

public static class PermissionCodes
{
    public const string PastriesView = "pastries.view";
    public const string PastriesCreate = "pastries.create";
    public const string PastriesUpdate = "pastries.update";
    public const string PastriesDelete = "pastries.delete";
    public const string CategoriesManage = "categories.manage";
    public const string OrdersView = "orders.view";
    public const string OrdersCreate = "orders.create";
    public const string OrdersUpdate = "orders.update";
    public const string OrdersCancel = "orders.cancel";
    public const string OrdersDelete = "orders.delete";
    public const string ConsumersView = "consumers.view";
    public const string ConsumersManage = "consumers.manage";
    public const string UsersManage = "users.manage";
    public const string RolesManage = "roles.manage";

    public static readonly IReadOnlyList<string> All =
    [
        PastriesView, PastriesCreate, PastriesUpdate, PastriesDelete, CategoriesManage,
        OrdersView, OrdersCreate, OrdersUpdate, OrdersCancel, OrdersDelete,
        ConsumersView, ConsumersManage,
        UsersManage, RolesManage,
    ];
}

public static class AccountTypes
{
    public const string Consumer = "consumer";
    public const string Staff = "staff";
}
