IF OBJECT_ID('dbo.finance_account', 'U') IS NULL
CREATE TABLE dbo.finance_account (
    code varchar(12) NOT NULL PRIMARY KEY,
    name nvarchar(120) NOT NULL,
    accountGroup nvarchar(120) NOT NULL
);

IF OBJECT_ID('dbo.finance_month', 'U') IS NULL
CREATE TABLE dbo.finance_month (
    period char(7) NOT NULL PRIMARY KEY,
    bankBalance decimal(18,6) NOT NULL,
    adjustment decimal(18,6) NOT NULL
);

IF OBJECT_ID('dbo.finance_entry', 'U') IS NULL
CREATE TABLE dbo.finance_entry (
    id int IDENTITY PRIMARY KEY,
    period char(7) NOT NULL REFERENCES dbo.finance_month(period),
    direction varchar(7) NOT NULL CHECK (direction IN ('credit', 'debit')),
    accountCode varchar(12) NULL,
    entryDate date NULL,
    description nvarchar(200) NOT NULL,
    planned decimal(18,6) NULL,
    actual decimal(18,6) NULL,
    includedInCard bit NOT NULL DEFAULT 0,
    sourceRow int NULL,
    sourceDirection varchar(7) NULL,
    revision rowversion NOT NULL,
    CONSTRAINT finance_entry_account_fk FOREIGN KEY (accountCode) REFERENCES dbo.finance_account(code)
);

IF COL_LENGTH('dbo.finance_account', 'direction') IS NOT NULL
BEGIN
    DECLARE @dropAccountConstraints nvarchar(max) = N'';
    SELECT @dropAccountConstraints += N'ALTER TABLE dbo.finance_entry DROP CONSTRAINT ' + QUOTENAME(name) + N';'
    FROM sys.foreign_keys
    WHERE parent_object_id = OBJECT_ID('dbo.finance_entry')
      AND referenced_object_id = OBJECT_ID('dbo.finance_account');
    EXEC sys.sp_executesql @dropAccountConstraints;

    SET @dropAccountConstraints = N'';
    SELECT @dropAccountConstraints += N'ALTER TABLE dbo.finance_account DROP CONSTRAINT ' + QUOTENAME(name) + N';'
    FROM sys.objects
    WHERE parent_object_id = OBJECT_ID('dbo.finance_account') AND type IN ('C', 'UQ');
    EXEC sys.sp_executesql @dropAccountConstraints;

    ALTER TABLE dbo.finance_account DROP COLUMN direction;
    ALTER TABLE dbo.finance_entry WITH CHECK ADD CONSTRAINT finance_entry_account_fk
        FOREIGN KEY (accountCode) REFERENCES dbo.finance_account(code);
END;

IF COL_LENGTH('dbo.finance_account', 'active') IS NULL
BEGIN
    ALTER TABLE dbo.finance_account ADD active bit NOT NULL CONSTRAINT finance_account_active_default DEFAULT 0;

    EXEC sys.sp_executesql N'    DECLARE @catalog TABLE (
        code varchar(12) PRIMARY KEY,
        name nvarchar(120) NOT NULL,
        accountGroup nvarchar(120) NOT NULL
    );
    INSERT INTO @catalog (code, name, accountGroup) VALUES
        (''CAT01'', N''Salário'', N''Fabrício''),
        (''CAT02'', N''13º'', N''Fabrício''),
        (''CAT03'', N''Antecipação de Férias'', N''Fabrício''),
        (''CAT04'', N''Projeto'', N''Netview''),
        (''CAT05'', N''IRPF'', N''Netview''),
        (''CAT06'', N''ISS'', N''Netview''),
        (''CAT07'', N''Colorado'', N''Voryn''),
        (''CAT08'', N''Colorado'', N''Albino''),
        (''CAT09'', N''Compras'', N''Albino''),
        (''CAT10'', N''Bradesco'', N''dti''),
        (''CAT11'', N''Reembolso'', N''dti''),
        (''CAT12'', N''Royalties'', N''clubkids''),
        (''CAT13'', N''Reembolso'', N''clubkids''),
        (''CAT14'', N''Compras'', N''Madalena''),
        (''CAT15'', N''Notebook'', N''Hammer''),
        (''CAT16'', N''Investimento'', N''Investimento''),
        (''CAT17'', N''DARF'', N''Investimento''),
        (''CAT18'', N''Financiamento'', N''Groelandia''),
        (''CAT19'', N''Condomínio'', N''Groelandia''),
        (''CAT20'', N''Luz'', N''Groelandia''),
        (''CAT21'', N''Internet'', N''Groelandia''),
        (''CAT22'', N''Melhorias'', N''Groelandia''),
        (''CAT23'', N''Manutenção'', N''Groelandia''),
        (''CAT24'', N''Mercado Pago'', N''Cartão''),
        (''CAT25'', N''Itaú'', N''Cartão''),
        (''CAT26'', N''BTG'', N''Cartão''),
        (''CAT27'', N''Nubank'', N''Cartão''),
        (''CAT28'', N''Bradesco Amz'', N''Cartão''),
        (''CAT29'', N''Inter'', N''Cartão''),
        (''CAT30'', N''Inglês'', N''Carla''),
        (''CAT31'', N''Faxineira'', N''Lucia''),
        (''CAT32'', N''Escola'', N''Bianca''),
        (''CAT33'', N''Aquisição'', N''Tiggo 7''),
        (''CAT34'', N''Seguro'', N''Tiggo 7''),
        (''CAT35'', N''Manutenção'', N''Tiggo 7''),
        (''CAT36'', N''Aquisição'', N''Ford Ka''),
        (''CAT37'', N''Seguro'', N''Ford Ka''),
        (''CAT38'', N''Manutenção'', N''Ford Ka''),
        (''CAT39'', N''Compras'', N''Fabrício''),
        (''CAT40'', N''Vendas'', N''Fabrício''),
        (''CAT41'', N''Compras'', N''Amanda''),
        (''CAT42'', N''Vendas'', N''Amanda''),
        (''CAT43'', N''Reserva'', N''Impostos'');

    -- Preserve every existing account code and promote the exact matches first.
    UPDATE a SET active = 1
    FROM dbo.finance_account a
    INNER JOIN (
        SELECT MIN(existing.code) AS code
        FROM dbo.finance_account existing
        INNER JOIN @catalog c ON existing.name = c.name AND existing.accountGroup = c.accountGroup
        GROUP BY c.code
    ) matches ON matches.code = a.code;

    INSERT INTO dbo.finance_account (code, name, accountGroup, active)
    SELECT CASE WHEN EXISTS (SELECT 1 FROM dbo.finance_account a WHERE a.code = c.code)
                THEN LEFT(REPLACE(CONVERT(varchar(36), NEWID()), ''-'', ''''), 12) ELSE c.code END,
           c.name, c.accountGroup, 1
    FROM @catalog c
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.finance_account a WHERE a.name = c.name AND a.accountGroup = c.accountGroup AND a.active = 1
    );

    CREATE UNIQUE INDEX finance_account_active_pair ON dbo.finance_account(name, accountGroup) WHERE active = 1;';
END;

IF COL_LENGTH('dbo.finance_entry', 'sourceDirection') IS NULL
BEGIN
    ALTER TABLE dbo.finance_entry ADD sourceDirection varchar(7) NULL;
    EXEC('UPDATE dbo.finance_entry SET sourceDirection = direction WHERE sourceRow IS NOT NULL');
    DROP INDEX IF EXISTS finance_source_row ON dbo.finance_entry;
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.finance_entry') AND name = 'finance_source_row')
EXEC('CREATE UNIQUE INDEX finance_source_row ON dbo.finance_entry(period, sourceDirection, sourceRow) WHERE sourceRow IS NOT NULL');

IF COL_LENGTH('dbo.finance_entry', 'installmentCurrent') IS NULL
BEGIN
    ALTER TABLE dbo.finance_entry ADD installmentCurrent int NULL, installmentTotal int NULL;
    EXEC('ALTER TABLE dbo.finance_entry WITH CHECK ADD CONSTRAINT finance_entry_installments_check CHECK (
        (installmentCurrent IS NULL AND installmentTotal IS NULL) OR
        (installmentCurrent IS NOT NULL AND installmentTotal IS NOT NULL AND
            installmentCurrent >= 1 AND installmentTotal >= installmentCurrent)
    )');
END;

IF OBJECT_ID('dbo.finance_month_rules', 'U') IS NULL
CREATE TABLE dbo.finance_month_rules (
    period char(7) NOT NULL PRIMARY KEY REFERENCES dbo.finance_month(period),
    sourceJson nvarchar(max) NULL CHECK (sourceJson IS NULL OR ISJSON(sourceJson) = 1),
    settingsJson nvarchar(max) NULL CHECK (settingsJson IS NULL OR ISJSON(settingsJson) = 1)
);
