SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

USE master;
GO

IF DB_ID(N'AmorettoBakery') IS NOT NULL
BEGIN
    ALTER DATABASE AmorettoBakery SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE AmorettoBakery;
END
GO

CREATE DATABASE AmorettoBakery;
GO

USE AmorettoBakery;
GO

CREATE TABLE dbo.Users
(
    Id            uniqueidentifier NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
    Username      NVARCHAR(50)      NOT NULL,
    FullName      NVARCHAR(100)     NOT NULL,
    Email         NVARCHAR(256)     NULL,
    PhoneNumber   NVARCHAR(20)      NULL,
    PasswordHash  NVARCHAR(500)     NOT NULL,
    IsActive      BIT               NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
    LastLoginAt   DATETIME2(0)      NULL,
    CreatedAt     DATETIME2(0)      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt     DATETIME2(0)      NULL,
    CONSTRAINT UQ_Users_Username UNIQUE (Username),
    CONSTRAINT CK_Users_Username CHECK (LEN(Username) >= 3 AND Username NOT LIKE N'% %')
);
GO

CREATE UNIQUE INDEX UQ_Users_Email ON dbo.Users (Email) WHERE Email IS NOT NULL;
GO

CREATE TABLE dbo.Roles
(
    Id            uniqueidentifier NOT NULL CONSTRAINT PK_Roles PRIMARY KEY,
    Name          NVARCHAR(50)      NOT NULL,
    Description   NVARCHAR(200)     NULL,
    IsSystem      BIT               NOT NULL CONSTRAINT DF_Roles_IsSystem DEFAULT (0),
    CreatedAt     DATETIME2(0)      NOT NULL CONSTRAINT DF_Roles_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Roles_Name UNIQUE (Name)
);
GO

CREATE TABLE dbo.Permissions
(
    Id            uniqueidentifier NOT NULL CONSTRAINT PK_Permissions PRIMARY KEY,
    Code          NVARCHAR(100)     NOT NULL,
    Module        NVARCHAR(50)      NOT NULL,
    Description   NVARCHAR(200)     NULL,
    CONSTRAINT UQ_Permissions_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.RolePermissions
(
    RoleId        uniqueidentifier NOT NULL,
    PermissionId  uniqueidentifier NOT NULL,
    CONSTRAINT PK_RolePermissions PRIMARY KEY (RoleId, PermissionId),
    CONSTRAINT FK_RolePermissions_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles (Id) ON DELETE CASCADE,
    CONSTRAINT FK_RolePermissions_Permissions FOREIGN KEY (PermissionId) REFERENCES dbo.Permissions (Id) ON DELETE CASCADE
);
GO

CREATE TABLE dbo.UserRoles
(
    UserId        uniqueidentifier           NOT NULL,
    RoleId        uniqueidentifier           NOT NULL,
    AssignedAt    DATETIME2(0)  NOT NULL CONSTRAINT DF_UserRoles_AssignedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES dbo.Users (Id) ON DELETE CASCADE,
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles (Id) ON DELETE CASCADE
);
GO

CREATE INDEX IX_UserRoles_RoleId ON dbo.UserRoles (RoleId);
CREATE INDEX IX_RolePermissions_PermissionId ON dbo.RolePermissions (PermissionId);
GO

CREATE TABLE dbo.Consumers
(
    Id            uniqueidentifier NOT NULL CONSTRAINT PK_Consumers PRIMARY KEY,
    Username      NVARCHAR(50)      NOT NULL,
    FullName      NVARCHAR(100)     NOT NULL,
    Email         NVARCHAR(256)     NULL,
    PhoneNumber   NVARCHAR(20)      NOT NULL,
    PasswordHash  NVARCHAR(500)     NOT NULL,
    IsActive      BIT               NOT NULL CONSTRAINT DF_Consumers_IsActive DEFAULT (1),
    LastLoginAt   DATETIME2(0)      NULL,
    CreatedAt     DATETIME2(0)      NOT NULL CONSTRAINT DF_Consumers_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt     DATETIME2(0)      NULL,
    CONSTRAINT UQ_Consumers_Username UNIQUE (Username),
    CONSTRAINT CK_Consumers_Username CHECK (LEN(Username) >= 3 AND Username NOT LIKE N'% %')
);
GO

CREATE UNIQUE INDEX UQ_Consumers_Email ON dbo.Consumers (Email) WHERE Email IS NOT NULL;
GO

CREATE TABLE dbo.Categories
(
    Id            uniqueidentifier NOT NULL CONSTRAINT PK_Categories PRIMARY KEY,
    Name          NVARCHAR(50)      NOT NULL,
    Slug          NVARCHAR(50)      NOT NULL,
    SortOrder     INT               NOT NULL CONSTRAINT DF_Categories_SortOrder DEFAULT (0),
    CONSTRAINT UQ_Categories_Slug UNIQUE (Slug)
);
GO

CREATE TABLE dbo.Pastries
(
    Id              uniqueidentifier NOT NULL CONSTRAINT PK_Pastries PRIMARY KEY,
    CategoryId      uniqueidentifier               NOT NULL,
    Name            NVARCHAR(100)     NOT NULL,
    Slug            NVARCHAR(100)     NOT NULL,
    Description     NVARCHAR(1000)    NULL,
    Price           DECIMAL(12,0)     NOT NULL,
    ImageUrl        NVARCHAR(300)     NULL,
    IsFeatured      BIT               NOT NULL CONSTRAINT DF_Pastries_IsFeatured DEFAULT (0),
    IsAvailable     BIT               NOT NULL CONSTRAINT DF_Pastries_IsAvailable DEFAULT (1),
    CreatedByUserId uniqueidentifier               NULL,
    UpdatedByUserId uniqueidentifier               NULL,
    CreatedAt       DATETIME2(0)      NOT NULL CONSTRAINT DF_Pastries_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt       DATETIME2(0)      NULL,
    CONSTRAINT UQ_Pastries_Slug UNIQUE (Slug),
    CONSTRAINT CK_Pastries_Price CHECK (Price >= 0),
    CONSTRAINT FK_Pastries_Categories FOREIGN KEY (CategoryId) REFERENCES dbo.Categories (Id),
    CONSTRAINT FK_Pastries_CreatedBy FOREIGN KEY (CreatedByUserId) REFERENCES dbo.Users (Id),
    CONSTRAINT FK_Pastries_UpdatedBy FOREIGN KEY (UpdatedByUserId) REFERENCES dbo.Users (Id)
);
GO

CREATE INDEX IX_Pastries_CategoryId ON dbo.Pastries (CategoryId);
GO

CREATE TABLE dbo.Orders
(
    Id               uniqueidentifier NOT NULL CONSTRAINT PK_Orders PRIMARY KEY,
    OrderCode        NVARCHAR(20)      NOT NULL,
    ConsumerId       uniqueidentifier               NOT NULL,
    Status           NVARCHAR(20)      NOT NULL CONSTRAINT DF_Orders_Status DEFAULT (N'Pending'),

    RecipientName    NVARCHAR(100)     NOT NULL,
    RecipientPhone   NVARCHAR(20)      NOT NULL,
    DeliveryAddress  NVARCHAR(300)     NOT NULL,
    District         NVARCHAR(50)      NULL,
    DeliveryDate     DATE              NOT NULL,
    DeliveryTimeSlot NVARCHAR(20)      NULL,
    Note             NVARCHAR(500)     NULL,

    IsCustom         BIT               NOT NULL CONSTRAINT DF_Orders_IsCustom DEFAULT (0),
    CustomRequest    NVARCHAR(1000)    NULL,
    CustomRequestImageUrl NVARCHAR(500) NULL,
    CustomDesign     NVARCHAR(1000)    NULL,
    CustomImageUrl   NVARCHAR(500)     NULL,
    CustomPrice      DECIMAL(12,0)     NULL,

    Subtotal         DECIMAL(12,0)     NOT NULL CONSTRAINT DF_Orders_Subtotal DEFAULT (0),
    DeliveryFee      DECIMAL(12,0)     NOT NULL CONSTRAINT DF_Orders_DeliveryFee DEFAULT (0),
    DiscountAmount   DECIMAL(12,0)     NOT NULL CONSTRAINT DF_Orders_Discount DEFAULT (0),
    TotalAmount      AS (Subtotal + DeliveryFee - DiscountAmount) PERSISTED,
    PaymentMethod    NVARCHAR(20)      NOT NULL CONSTRAINT DF_Orders_PaymentMethod DEFAULT (N'Cash'),
    PaymentStatus    NVARCHAR(20)      NOT NULL CONSTRAINT DF_Orders_PaymentStatus DEFAULT (N'Unpaid'),

    HandledByUserId  uniqueidentifier  NULL,
    CreatedAt        DATETIME2(0)      NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt        DATETIME2(0)      NULL,
    CancelledAt      DATETIME2(0)      NULL,
    CancelReason     NVARCHAR(300)     NULL,

    CONSTRAINT UQ_Orders_OrderCode UNIQUE (OrderCode),
    CONSTRAINT FK_Orders_Consumers FOREIGN KEY (ConsumerId) REFERENCES dbo.Consumers (Id),
    CONSTRAINT FK_Orders_HandledBy FOREIGN KEY (HandledByUserId) REFERENCES dbo.Users (Id),
    CONSTRAINT CK_Orders_Status CHECK (Status IN (N'Pending', N'Confirmed', N'Baking', N'Delivering', N'Completed', N'Cancelled')),
    CONSTRAINT CK_Orders_PaymentMethod CHECK (PaymentMethod IN (N'Cash', N'BankTransfer')),
    CONSTRAINT CK_Orders_PaymentStatus CHECK (PaymentStatus IN (N'Unpaid', N'Paid', N'Refunded')),
    CONSTRAINT CK_Orders_Amounts CHECK (Subtotal >= 0 AND DeliveryFee >= 0 AND DiscountAmount >= 0 AND DiscountAmount <= Subtotal + DeliveryFee),
    CONSTRAINT CK_Orders_Custom CHECK ((IsCustom = 0 AND CustomRequest IS NULL AND CustomPrice IS NULL) OR (IsCustom = 1 AND CustomRequest IS NOT NULL)),
    CONSTRAINT CK_Orders_CustomPrice CHECK (CustomPrice IS NULL OR CustomPrice > 0),
    CONSTRAINT CK_Orders_CustomRequestImage CHECK (IsCustom = 1 OR CustomRequestImageUrl IS NULL)
);
GO

CREATE INDEX IX_Orders_ConsumerId ON dbo.Orders (ConsumerId, CreatedAt DESC);
CREATE INDEX IX_Orders_Status_DeliveryDate ON dbo.Orders (Status, DeliveryDate);
GO

CREATE TABLE dbo.OrderItems
(
    Id           uniqueidentifier NOT NULL CONSTRAINT PK_OrderItems PRIMARY KEY,
    OrderId      uniqueidentifier               NOT NULL,
    PastryId     uniqueidentifier               NOT NULL,
    PastryName   NVARCHAR(100)     NOT NULL,
    UnitPrice    DECIMAL(12,0)     NOT NULL,
    Quantity     INT               NOT NULL,
    LineTotal    AS (UnitPrice * Quantity) PERSISTED,
    CakeMessage  NVARCHAR(100)     NULL,
    CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id) ON DELETE CASCADE,
    CONSTRAINT FK_OrderItems_Pastries FOREIGN KEY (PastryId) REFERENCES dbo.Pastries (Id),
    CONSTRAINT CK_OrderItems_Quantity CHECK (Quantity > 0),
    CONSTRAINT CK_OrderItems_UnitPrice CHECK (UnitPrice >= 0)
);
GO

CREATE INDEX IX_OrderItems_OrderId ON dbo.OrderItems (OrderId);
CREATE INDEX IX_OrderItems_PastryId ON dbo.OrderItems (PastryId);
GO