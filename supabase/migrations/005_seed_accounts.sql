-- ============================================================
-- HR Industries ERP
-- Migration 005: Default Chart of Accounts Seeding
-- This runs as a function call after company creation
-- ============================================================

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_company_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- ============================================================
  -- ASSETS (1xxx)
  -- ============================================================

  -- Current Assets
  INSERT INTO accounts (company_id, code, name, account_type, industry, is_cash, is_receivable)
  VALUES
    (p_company_id, '1000', 'Current Assets',         'asset', 'shared', FALSE, FALSE),
    (p_company_id, '1010', 'Cash in Hand',            'asset', 'shared', TRUE,  FALSE),
    (p_company_id, '1020', 'Petty Cash',              'asset', 'shared', TRUE,  FALSE),
    (p_company_id, '1030', 'Bank Account – Primary',  'asset', 'shared', FALSE, FALSE),
    (p_company_id, '1040', 'Bank Account – Secondary','asset', 'shared', FALSE, FALSE),
    (p_company_id, '1100', 'Accounts Receivable',     'asset', 'shared', FALSE, TRUE),
    (p_company_id, '1110', 'Milk Sales Receivable',   'asset', 'dairy',  FALSE, TRUE),
    (p_company_id, '1120', 'Egg Sales Receivable',    'asset', 'poultry',FALSE, TRUE),
    (p_company_id, '1130', 'Paper Sales Receivable',  'asset', 'paper',  FALSE, TRUE),
    (p_company_id, '1200', 'Inventory – Dairy',       'asset', 'dairy',  FALSE, FALSE),
    (p_company_id, '1210', 'Grass & Feed Stock',      'asset', 'dairy',  FALSE, FALSE),
    (p_company_id, '1220', 'Dairy Medicines Stock',   'asset', 'dairy',  FALSE, FALSE),
    (p_company_id, '1300', 'Inventory – Poultry',     'asset', 'poultry',FALSE, FALSE),
    (p_company_id, '1310', 'Poultry Feed Stock',      'asset', 'poultry',FALSE, FALSE),
    (p_company_id, '1320', 'Poultry Vaccines Stock',  'asset', 'poultry',FALSE, FALSE),
    (p_company_id, '1400', 'Inventory – Paper',       'asset', 'paper',  FALSE, FALSE),
    (p_company_id, '1410', 'Raw Materials Stock',     'asset', 'paper',  FALSE, FALSE),
    (p_company_id, '1420', 'Finished Goods Stock',    'asset', 'paper',  FALSE, FALSE),
    (p_company_id, '1430', 'Spare Parts Stock',       'asset', 'paper',  FALSE, FALSE);

  -- Fixed Assets
  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    (p_company_id, '1500', 'Fixed Assets',            'asset', 'shared'),
    (p_company_id, '1510', 'Livestock – Cows',        'asset', 'dairy'),
    (p_company_id, '1520', 'Poultry Birds',           'asset', 'poultry'),
    (p_company_id, '1530', 'Paper Machines',          'asset', 'paper'),
    (p_company_id, '1540', 'Buildings & Land',        'asset', 'shared'),
    (p_company_id, '1550', 'Vehicles',                'asset', 'shared'),
    (p_company_id, '1560', 'Accumulated Depreciation','asset', 'shared');

  -- ============================================================
  -- LIABILITIES (2xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry, is_payable)
  VALUES
    (p_company_id, '2000', 'Current Liabilities',         'liability', 'shared', FALSE),
    (p_company_id, '2010', 'Accounts Payable',            'liability', 'shared', TRUE),
    (p_company_id, '2020', 'Payable – Feed Suppliers',    'liability', 'dairy',  TRUE),
    (p_company_id, '2030', 'Payable – Poultry Suppliers', 'liability', 'poultry',TRUE),
    (p_company_id, '2040', 'Payable – Paper Suppliers',   'liability', 'paper',  TRUE),
    (p_company_id, '2050', 'Salary Payable',              'liability', 'shared', FALSE),
    (p_company_id, '2060', 'GST Payable',                 'liability', 'shared', FALSE),
    (p_company_id, '2070', 'Advances Received',           'liability', 'shared', FALSE),
    (p_company_id, '2100', 'Long-Term Liabilities',       'liability', 'shared', FALSE),
    (p_company_id, '2110', 'Bank Loans',                  'liability', 'shared', FALSE);

  -- ============================================================
  -- EQUITY (3xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    (p_company_id, '3000', 'Partners'' Equity',           'equity', 'shared'),
    (p_company_id, '3010', 'Partner Capital – Common',    'equity', 'shared'),
    (p_company_id, '3020', 'Partner Drawing – Common',    'equity', 'shared'),
    (p_company_id, '3030', 'Retained Earnings',           'equity', 'shared'),
    (p_company_id, '3040', 'Current Year Profit/Loss',    'equity', 'shared');

  -- ============================================================
  -- REVENUE (4xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    -- Dairy Revenue
    (p_company_id, '4000', 'Revenue – Dairy',         'revenue', 'dairy'),
    (p_company_id, '4010', 'Milk Sales',              'revenue', 'dairy'),
    (p_company_id, '4020', 'Calf Sales',              'revenue', 'dairy'),
    (p_company_id, '4030', 'Dung Sales',              'revenue', 'dairy'),
    (p_company_id, '4040', 'Other Dairy Income',      'revenue', 'dairy'),
    -- Poultry Revenue
    (p_company_id, '4100', 'Revenue – Poultry',       'revenue', 'poultry'),
    (p_company_id, '4110', 'Egg Sales',               'revenue', 'poultry'),
    (p_company_id, '4120', 'Bird Sales',              'revenue', 'poultry'),
    (p_company_id, '4130', 'Other Poultry Income',    'revenue', 'poultry'),
    -- Paper Revenue
    (p_company_id, '4200', 'Revenue – Paper',         'revenue', 'paper'),
    (p_company_id, '4210', 'Paper Sales',             'revenue', 'paper'),
    (p_company_id, '4220', 'Scrap Sales',             'revenue', 'paper'),
    (p_company_id, '4230', 'Other Paper Income',      'revenue', 'paper');

  -- ============================================================
  -- EXPENSES (5xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    -- Dairy Expenses
    (p_company_id, '5000', 'Expenses – Dairy',           'expense', 'dairy'),
    (p_company_id, '5010', 'Grass Purchase',             'expense', 'dairy'),
    (p_company_id, '5020', 'Cattle Feed',                'expense', 'dairy'),
    (p_company_id, '5030', 'Veterinary Expenses',        'expense', 'dairy'),
    (p_company_id, '5040', 'Dairy Medicines',            'expense', 'dairy'),
    (p_company_id, '5050', 'Cow Purchase',               'expense', 'dairy'),
    (p_company_id, '5060', 'Dairy Labour / Salaries',    'expense', 'dairy'),
    (p_company_id, '5070', 'Dairy Electricity',          'expense', 'dairy'),
    (p_company_id, '5080', 'Dairy Transport',            'expense', 'dairy'),
    (p_company_id, '5090', 'Dairy Maintenance',          'expense', 'dairy'),
    (p_company_id, '5099', 'Other Dairy Expenses',       'expense', 'dairy'),
    -- Poultry Expenses
    (p_company_id, '5100', 'Expenses – Poultry',         'expense', 'poultry'),
    (p_company_id, '5110', 'Poultry Feed',               'expense', 'poultry'),
    (p_company_id, '5120', 'Poultry Medicines',          'expense', 'poultry'),
    (p_company_id, '5130', 'Poultry Vaccines',           'expense', 'poultry'),
    (p_company_id, '5140', 'Bird Purchase',              'expense', 'poultry'),
    (p_company_id, '5150', 'Poultry Labour / Salaries',  'expense', 'poultry'),
    (p_company_id, '5160', 'Poultry Electricity',        'expense', 'poultry'),
    (p_company_id, '5170', 'Poultry Transport',          'expense', 'poultry'),
    (p_company_id, '5199', 'Other Poultry Expenses',     'expense', 'poultry'),
    -- Paper Expenses
    (p_company_id, '5200', 'Expenses – Paper',           'expense', 'paper'),
    (p_company_id, '5210', 'Raw Materials',              'expense', 'paper'),
    (p_company_id, '5220', 'Chemicals',                  'expense', 'paper'),
    (p_company_id, '5230', 'Paper Labour / Salaries',    'expense', 'paper'),
    (p_company_id, '5240', 'Paper Electricity',          'expense', 'paper'),
    (p_company_id, '5250', 'Machine Maintenance',        'expense', 'paper'),
    (p_company_id, '5260', 'Spare Parts',                'expense', 'paper'),
    (p_company_id, '5270', 'Paper Transport',            'expense', 'paper'),
    (p_company_id, '5299', 'Other Paper Expenses',       'expense', 'paper'),
    -- Shared Expenses
    (p_company_id, '5900', 'Shared Expenses',            'expense', 'shared'),
    (p_company_id, '5910', 'Office Expenses',            'expense', 'shared'),
    (p_company_id, '5920', 'Bank Charges',               'expense', 'shared'),
    (p_company_id, '5930', 'Depreciation',               'expense', 'shared'),
    (p_company_id, '5940', 'Interest Expense',           'expense', 'shared'),
    (p_company_id, '5950', 'Miscellaneous Expenses',     'expense', 'shared');

  -- Create default bank accounts linked to account codes
  INSERT INTO bank_accounts (
    company_id, account_id, name, account_type, opening_balance, current_balance
  )
  SELECT
    p_company_id,
    id,
    name,
    CASE
      WHEN code = '1010' THEN 'cash'
      WHEN code = '1020' THEN 'cash'
      ELSE 'current'
    END,
    0,
    0
  FROM accounts
  WHERE company_id = p_company_id
    AND code IN ('1010', '1020', '1030', '1040');

END;
$$;
