// Both tables are local to a single Merit wallet, including after Bank enrollment.
export const dailySchema=`
 CREATE TABLE IF NOT EXISTS daily_calendar (
   date TEXT PRIMARY KEY, cycle TEXT NOT NULL, day INTEGER NOT NULL, streak INTEGER NOT NULL,
   amount INTEGER NOT NULL, bonus INTEGER NOT NULL, version INTEGER NOT NULL,
   created INTEGER NOT NULL, wallet TEXT, UNIQUE(cycle, day));
 CREATE TABLE IF NOT EXISTS daily_receipts (
   account TEXT, date TEXT, cycle TEXT, day INTEGER, balanceBefore INTEGER, balanceAfter INTEGER,
   claimedAt TEXT, PRIMARY KEY(account,date), UNIQUE(account,cycle,day));`;
