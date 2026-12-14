-- Lets customers add a photo of the cake they want to a custom order.
-- Safe to run more than once. New databases get this column from AmorettoBakery.sql.
-- One batch with no GO lines, so it also runs in the Azure portal's Query editor.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF COL_LENGTH(N'dbo.Orders', N'CustomRequestImageUrl') IS NULL
    ALTER TABLE dbo.Orders ADD CustomRequestImageUrl NVARCHAR(500) NULL;

-- EXEC runs this after the column above exists.
IF OBJECT_ID(N'dbo.CK_Orders_CustomRequestImage', N'C') IS NULL
    EXEC (N'ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_CustomRequestImage CHECK (IsCustom = 1 OR CustomRequestImageUrl IS NULL);');

SELECT
    CASE WHEN COL_LENGTH(N'dbo.Orders', N'CustomRequestImageUrl') IS NOT NULL
          AND OBJECT_ID(N'dbo.CK_Orders_CustomRequestImage', N'C') IS NOT NULL
         THEN N'Custom request photo column is ready.'
         ELSE N'Something is missing. Please check the messages above.' END AS Result;
