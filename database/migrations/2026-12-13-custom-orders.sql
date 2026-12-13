-- Adds custom cake orders to an existing AmorettoBakery database.
-- Safe to run more than once. New databases get these columns from AmorettoBakery.sql.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.Orders', N'IsCustom') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD
        IsCustom       BIT            NOT NULL CONSTRAINT DF_Orders_IsCustom DEFAULT (0),
        CustomRequest  NVARCHAR(1000) NULL,
        CustomDesign   NVARCHAR(1000) NULL,
        CustomImageUrl NVARCHAR(500)  NULL,
        CustomPrice    DECIMAL(12,0)  NULL;
END
GO

IF OBJECT_ID(N'dbo.CK_Orders_Custom', N'C') IS NULL
    ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_Custom CHECK
        ((IsCustom = 0 AND CustomRequest IS NULL AND CustomPrice IS NULL) OR (IsCustom = 1 AND CustomRequest IS NOT NULL));
GO

IF OBJECT_ID(N'dbo.CK_Orders_CustomPrice', N'C') IS NULL
    ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_CustomPrice CHECK (CustomPrice IS NULL OR CustomPrice > 0);
GO
