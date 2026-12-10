SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

USE AmorettoBakery;
GO

INSERT INTO dbo.Permissions (Id, Code, Module, Description) VALUES
    (NEWID(), N'pastries.view',        N'Pastries',   N'See all pastries, including unavailable ones'),
    (NEWID(), N'pastries.create',      N'Pastries',   N'Add new pastries'),
    (NEWID(), N'pastries.update',      N'Pastries',   N'Edit pastries, prices and availability'),
    (NEWID(), N'pastries.delete',      N'Pastries',   N'Delete pastries'),
    (NEWID(), N'categories.manage',    N'Pastries',   N'Add, edit and delete categories'),
    (NEWID(), N'orders.view',          N'Orders',     N'See all orders'),
    (NEWID(), N'orders.create',        N'Orders',     N'Create orders for customers, e.g. phone orders'),
    (NEWID(), N'orders.update',        N'Orders',     N'Change order status, payment status and delivery details'),
    (NEWID(), N'orders.cancel',        N'Orders',     N'Cancel orders'),
    (NEWID(), N'orders.delete',        N'Orders',     N'Delete orders permanently'),
    (NEWID(), N'consumers.view',       N'Consumers',  N'See customer accounts'),
    (NEWID(), N'consumers.manage',     N'Consumers',  N'Deactivate or edit customer accounts'),
    (NEWID(), N'users.manage',         N'Admin',      N'Add, edit and deactivate back-office users'),
    (NEWID(), N'roles.manage',         N'Admin',      N'Create roles and assign permissions');
GO

INSERT INTO dbo.Roles (Id, Name, Description, IsSystem) VALUES
    (NEWID(), N'Admin',   N'Full access, including users and roles', 1),
    (NEWID(), N'Manager', N'Runs the menu and orders',               1),
    (NEWID(), N'Staff',   N'Handles day-to-day orders',              1);
GO

INSERT INTO dbo.RolePermissions (RoleId, PermissionId)
SELECT r.Id, p.Id FROM dbo.Roles r CROSS JOIN dbo.Permissions p WHERE r.Name = N'Admin';

INSERT INTO dbo.RolePermissions (RoleId, PermissionId)
SELECT r.Id, p.Id FROM dbo.Roles r JOIN dbo.Permissions p
    ON p.Module IN (N'Pastries', N'Orders') OR p.Code = N'consumers.view'
WHERE r.Name = N'Manager';

INSERT INTO dbo.RolePermissions (RoleId, PermissionId)
SELECT r.Id, p.Id FROM dbo.Roles r JOIN dbo.Permissions p
    ON p.Code IN (N'pastries.view', N'orders.view', N'orders.create', N'orders.update')
WHERE r.Name = N'Staff';
GO

INSERT INTO dbo.Users (Id, Username, FullName, Email, PasswordHash) VALUES
    (NEWID(), N'nhat.minh', N'Nhat Minh', NULL, N'AQAAAAIAAYagAAAAEJgrRpxvyZ5mEWuinAfaIkVdLsnEQLSkFIc5JetarW2wQa+EDRZ4X42F8+23Fedcrw==');

INSERT INTO dbo.UserRoles (UserId, RoleId)
SELECT u.Id, r.Id FROM dbo.Users u JOIN dbo.Roles r ON r.Name = N'Admin' WHERE u.Username = N'nhat.minh';
GO

INSERT INTO dbo.Categories (Id, Name, Slug, SortOrder) VALUES
    (NEWID(), N'Cakes',     N'cakes',     1),
    (NEWID(), N'Mousse',    N'mousse',    2),
    (NEWID(), N'Pastries',  N'pastries',  3);
GO

INSERT INTO dbo.Pastries (Id, CategoryId, Name, Slug, Description, Price, ImageUrl, IsFeatured) VALUES
    (NEWID(), (SELECT Id FROM dbo.Categories WHERE Slug = N'mousse'),   N'Passion Fruit Mango Mousse', N'passion-fruit-mango-mousse',
        N'Light cheesecake mousse on a biscuit base, topped with passion fruit and mango glaze, dried orange and rosemary.', 450000, N'images/products/passion-mango-mousse.jpg', 1),
    (NEWID(), (SELECT Id FROM dbo.Categories WHERE Slug = N'pastries'), N'Swan Choux',                 N'swan-choux',
        N'Crisp craquelin choux shaped into a pair of swans and filled with vanilla diplomat cream.', 65000, N'images/products/swan-choux.jpg', 1),
    (NEWID(), (SELECT Id FROM dbo.Categories WHERE Slug = N'cakes'),    N'Triple Chocolate Cake',      N'triple-chocolate-cake',
        N'Layers of cocoa sponge and chocolate-chip cream, finished with milk chocolate buttercream.', 420000, N'images/products/chocolate-cake.jpg', 1),
    (NEWID(), (SELECT Id FROM dbo.Categories WHERE Slug = N'cakes'),    N'Lychee Elderflower Cake',    N'lychee-elderflower-cake',
        N'Vanilla sponge with lychee and elderflower cream, crowned with fresh lychees and gold leaf.', 480000, N'images/products/lychee-elderflower-cake.jpg', 1),
    (NEWID(), (SELECT Id FROM dbo.Categories WHERE Slug = N'mousse'),   N'Classic Tiramisu',           N'classic-tiramisu',
        N'Espresso-soaked ladyfingers layered with mascarpone cream and dusted with cocoa.', 85000, N'images/products/tiramisu.jpg', 1),
    (NEWID(), (SELECT Id FROM dbo.Categories WHERE Slug = N'cakes'),    N'Lemon Mint Cake',            N'lemon-mint-cake',
        N'Zesty lemon sponge with lemon curd and cream cheese frosting, finished with lime zest and mint.', 390000, N'images/products/lemon-mint-cake.jpg', 1);
GO

INSERT INTO dbo.Consumers (Id, Username, FullName, Email, PhoneNumber, PasswordHash) VALUES
    (NEWID(), N'testuser', N'Nguyen Van An', N'an.nguyen@example.com', N'0900000001', N'AQAAAAIAAYagAAAAEAztESNaTCqlcmtSfUmxCh0YY7FjHjXZ3itNF2+KWz0a/MbVS6XBGJksTRw92o9HNw==');
GO

DECLARE @consumerId UNIQUEIDENTIFIER = (SELECT Id FROM dbo.Consumers WHERE Username = N'testuser');
DECLARE @orderId UNIQUEIDENTIFIER = NEWID();

INSERT INTO dbo.Orders (Id, OrderCode, ConsumerId, RecipientName, RecipientPhone, DeliveryAddress, District,
                        DeliveryDate, DeliveryTimeSlot, Note, DeliveryFee, PaymentMethod)
VALUES (@orderId, N'AMR-000001', @consumerId, N'Nguyen Van An', N'0900000001', N'12 Example Street', N'Hoang Mai',
        DATEADD(DAY, 1, CAST(SYSDATETIME() AS DATE)), N'14:00-16:00', N'Please call before delivery', 30000, N'BankTransfer');

INSERT INTO dbo.OrderItems (Id, OrderId, PastryId, PastryName, UnitPrice, Quantity, CakeMessage)
SELECT NEWID(), @orderId, Id, Name, Price, 1, N'Happy 2nd birthday!' FROM dbo.Pastries WHERE Slug = N'passion-fruit-mango-mousse'
UNION ALL
SELECT NEWID(), @orderId, Id, Name, Price, 4, NULL FROM dbo.Pastries WHERE Slug = N'swan-choux';

UPDATE dbo.Orders SET Subtotal = (SELECT SUM(LineTotal) FROM dbo.OrderItems WHERE OrderId = @orderId) WHERE Id = @orderId;
GO

SELECT 'Users' AS [Table], COUNT(*) AS [Rows] FROM dbo.Users
UNION ALL SELECT 'Roles', COUNT(*) FROM dbo.Roles
UNION ALL SELECT 'Permissions', COUNT(*) FROM dbo.Permissions
UNION ALL SELECT 'RolePermissions', COUNT(*) FROM dbo.RolePermissions
UNION ALL SELECT 'UserRoles', COUNT(*) FROM dbo.UserRoles
UNION ALL SELECT 'Consumers', COUNT(*) FROM dbo.Consumers
UNION ALL SELECT 'Categories', COUNT(*) FROM dbo.Categories
UNION ALL SELECT 'Pastries', COUNT(*) FROM dbo.Pastries
UNION ALL SELECT 'Orders', COUNT(*) FROM dbo.Orders
UNION ALL SELECT 'OrderItems', COUNT(*) FROM dbo.OrderItems;
GO
