-- The API moved from amoretto-api-b6dn (East Asia, Hong Kong) to amoretto-api-b6dn-jp (Japan East), because
-- the Claude API doesn't accept requests from Hong Kong. Uploaded pictures were copied to the new app, so
-- this points their saved links at the new address.
-- Safe to run more than once: after the first run, no link contains the old address.
-- One batch with no GO lines, so it also runs in the Azure portal's Query editor.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

DECLARE @old NVARCHAR(100) = N'https://amoretto-api-b6dn.azurewebsites.net/';
DECLARE @new NVARCHAR(100) = N'https://amoretto-api-b6dn-jp.azurewebsites.net/';

UPDATE dbo.Pastries SET ImageUrl = REPLACE(ImageUrl, @old, @new)
WHERE ImageUrl LIKE @old + N'%';

UPDATE dbo.Orders SET CustomImageUrl = REPLACE(CustomImageUrl, @old, @new)
WHERE CustomImageUrl LIKE @old + N'%';

UPDATE dbo.Orders SET CustomRequestImageUrl = REPLACE(CustomRequestImageUrl, @old, @new)
WHERE CustomRequestImageUrl LIKE @old + N'%';

SELECT
    (SELECT COUNT(*) FROM dbo.Pastries WHERE ImageUrl LIKE @old + N'%')
  + (SELECT COUNT(*) FROM dbo.Orders WHERE CustomImageUrl LIKE @old + N'%' OR CustomRequestImageUrl LIKE @old + N'%') AS LinksStillOnOldApi,
    N'Picture links point at the new API.' AS Result;
