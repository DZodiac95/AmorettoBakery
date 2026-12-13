-- Adds custom cake orders to an existing AmorettoBakery database.
-- Safe to run more than once. New databases get these columns from AmorettoBakery.sql.
-- One batch with no GO lines, so it also runs in the Azure portal's Query editor.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF COL_LENGTH(N'dbo.Orders', N'IsCustom') IS NULL
    ALTER TABLE dbo.Orders ADD
        IsCustom       BIT            NOT NULL CONSTRAINT DF_Orders_IsCustom DEFAULT (0),
        CustomRequest  NVARCHAR(1000) NULL,
        CustomDesign   NVARCHAR(1000) NULL,
        CustomImageUrl NVARCHAR(500)  NULL,
        CustomPrice    DECIMAL(12,0)  NULL;

-- EXEC runs these after the columns above exist.
IF OBJECT_ID(N'dbo.CK_Orders_Custom', N'C') IS NULL
    EXEC (N'ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_Custom CHECK
        ((IsCustom = 0 AND CustomRequest IS NULL AND CustomPrice IS NULL) OR (IsCustom = 1 AND CustomRequest IS NOT NULL));');

IF OBJECT_ID(N'dbo.CK_Orders_CustomPrice', N'C') IS NULL
    EXEC (N'ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_CustomPrice CHECK (CustomPrice IS NULL OR CustomPrice > 0);');

SELECT
    CASE WHEN COL_LENGTH(N'dbo.Orders', N'IsCustom') IS NOT NULL
          AND OBJECT_ID(N'dbo.CK_Orders_Custom', N'C') IS NOT NULL
          AND OBJECT_ID(N'dbo.CK_Orders_CustomPrice', N'C') IS NOT NULL
         THEN N'Custom cake columns are ready.'
         ELSE N'Something is missing. Please check the messages above.' END AS Result;
