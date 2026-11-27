-- 刷卡紀錄支援日圓：永豐同一組卡號除了台幣、美金外還有日圓帳單，
-- 原本的 check 只允許 TWD/USD，日圓卡存不進去。
-- (股票 stock_trades 的幣別維持 TWD/USD 不動，那邊沒有日圓標的)

alter table credit_cards
  drop constraint if exists credit_cards_currency_check;

alter table credit_cards
  add constraint credit_cards_currency_check
  check (currency in ('TWD', 'USD', 'JPY'));
