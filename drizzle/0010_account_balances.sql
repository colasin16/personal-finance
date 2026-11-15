CREATE TABLE "account_balances" (
	"account_id" uuid NOT NULL,
	"household_id" uuid NOT NULL,
	"date" date NOT NULL,
	"balance_cents" bigint NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_balances_account_id_date_pk" PRIMARY KEY("account_id","date")
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "balance_derived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Row Level Security as in 0006: readable with the account; only bank sync (system database) writes balances.
ALTER TABLE "account_balances" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY account_balances_select ON account_balances FOR SELECT
  USING (account_id = any((select private.visible_account_ids())::uuid[]));
