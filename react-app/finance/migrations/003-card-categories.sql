CREATE TABLE dbo.finance_card_category (
    merchantKey nvarchar(250) COLLATE Latin1_General_100_BIN2 NOT NULL PRIMARY KEY,
    merchant nvarchar(250) NOT NULL,
    category nvarchar(120) NOT NULL
);
