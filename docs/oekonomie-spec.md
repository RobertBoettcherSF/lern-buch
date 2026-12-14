# LERN economy model – specification for the simulation

Audience: the developer of the static JS simulation (repo folder `src`). Source of truth for the rules: the book "das LERN", chapter 8 (German), which follows Robert Beach's design (Beach chapters 39–43, plus 19, 22, 27–29, 37). Tags: **[Beach]** = in Beach; **[Robert]** = Robert's addition; **[design]** = our own working proposal that the simulation is meant to test. All numeric defaults are *starting guesses*, not book facts.

Version 1.0, 14 Dec 2026 (matches book draft v2.1).

---

## 1. Concept in one page

- Money is an *entitlement* (a claim on goods and services), pure fiat, no gold or other backing [Beach ch. 39, 40].
- **Every LERN level has its own currency**: L1-credits, L2-credits, L3-credits, L4-credits (generic: LX-credits). The overall brand name is **open**; in code use `credits` plus a level index. L8-credits are only an outlook (think € or USD); the simulation covers **L1–L4**, with Landshut as reference region [Beach ch. 39; Robert].
- The council (Gremium, "LERNed") of a level **creates and destroys** credits of that level directly, but not arbitrarily [Beach ch. 40]. No caps from above; higher levels give principles and help and may hand credits down [Beach ch. 39, 40, 43].
- A level can never run out of *its own* credits (e.g. elder care in an L1 is paid with L1-credits). The real limits are **labour, goods and trust in the credits** (Beach's three limits, §6) [Beach ch. 40; Robert].
- Scarce goods that the local level lacks (technical textbooks, hardware, fuel) are bought for **credits of the appropriate level**, obtained by **exchange**; the rate floats and punishes over-issue [Robert, derived from Beach ch. 39 Gresham / "fluid, self-stabilizing"].
- All economic **parameters are decided by council resolution** of that level and can change during a run [Robert; Beach ch. 40, 43].

---

## 2. Entities

```ts
type Level = 1 | 2 | 3 | 4;           // 5..8 are outlook only

interface Wallet { balance: number; dispoLimit: number; }   // balance >= -dispoLimit

interface Person {
  id: string;                  // account number, e.g. "RG-044-8" (ID = account number)
  home: string;                // id of the L1 council
  age: number;                 // >= 15 gets an entitlement limit (dispo) [Beach ch. 40]
  skills: string[];
  employed: boolean;           // task assigned by council
  wallets: Record<Level, Wallet>;   // one number, one balance per level
  hunger: number;              // consecutive days below meal threshold
}

interface Council {
  id: string; level: Level; parent: string | null; children: string[];
  members: string[];           // people (L1) or child councils (L2+)
  params: Params;
  pending: PendingChange[];    // decided, not yet effective (notice period)
  books: Books;
  log: DecisionLogEntry[];     // the "Beschlussbuch"
}

interface Books {
  circulation: number;         // sum of this level's credits in all wallets and accounts
  created: number; destroyed: number;      // cumulative
  budgets: Record<BudgetTitle, Budget>;
  loans: Loan[];
  exchange: ExchangeDesk;
  stock: Record<Good, number>; // community stock (meals, fuel, books, hardware, ...)
  trust: number;               // 0..1, see section 9
}
```

Ledger rule: every credit belongs to exactly **one level**; X-credits are created and destroyed **only** by councils of level X. Invariant per level (assert every tick): `circulation = created − destroyed`. Overdrafts count as created credits (negative balances are claims of the issuing council).

---

## 3. Parameters (council-adjustable)

```ts
interface Params {
  // creation
  wageRates: Record<TaskClass, number>;     // remuneration rates ("Vergütungssätze"), own-level credits
  monthlyIssue: number;                     // council-chosen issuance for budgets, per month
  // baseline entitlement
  welcomeAmount: number;                    // one-off at admission (Willkommensgeld / "Begrüßungsgeld") [Robert]
  allowanceAmount: number;                  // basic allocation per person and interval (Grundzuteilung, UBI-like) [Robert]
  allowanceIntervalDays: number;            // e.g. 30
  allowanceGroups: ("adults"|"children"|"elderly"|"all")[];
  // negative interest
  demurrageRatePerMonth: number;            // 0, 0.02, 0.05, 0.10 ... [Beach example: 10 %/month]
  demurrageExemption: number;               // allowance below which nothing is deducted
  demurrageExemptKinds: ("project"|"education"|"budget")[];
  // overdraft (Dispo = Beach's "limit of entitlement")
  dispoAdult: number; dispoChild: number; dispoBusiness: number;
  // loans (always interest-free [Beach ch. 39])
  loanMaxTermDays: number; loanMaxPerApplicant: number;
  defaultForgiveShare: number;              // 0..1, share written off on default
  riskTolerance: number;                    // 0..1, chance a previous defaulter gets a new loan
  // budgets
  budgetShares: Record<BudgetTitle, number>;
  // rationing and public price list
  ration: Record<Good, number>;             // per capita per day, 0 = not rationed
  requisitionPrice: Record<Good, number>;   // price list for requisition, own-level credits
  // exchange between levels
  exchange: { refRate: Record<Level, number>; spread: number; dailyLimit: number; blocked: boolean };
  // governance
  noticeDays: number;                       // default 7
  sunsetDays: number;                       // default 90
}
```

Parameter changes only via the procedure in §8. Nothing in the simulation may mutate `Params` any other way.

---

## 4. Level-local currencies and exchange between levels

**Reach (illustration):** L1 ≈ 150 people; L2 ≈ 9 L1; L3 ≈ 9 L2; L4 ≈ city or Landkreis Landshut; L8 would reach a national or continental scale like € or USD.

**Preferred currency (Gresham) [Beach ch. 39]:** for everyday purchases agents use lower-level credits first and keep higher-level credits, because those are wider usable. Implement: a payment to a seller of level X is made in X-credits; the buyer pays from the X wallet if possible, otherwise converts from lower wallets through the desk (or fails).

**Who prices in what:** a seller of level X quotes prices in X-credits. An L1 farmer sells in L1-credits; a L3 book depot in L3-credits; external sellers: see §10.

**Exchange desk (Wechselstelle) [design]:** each council has one (two bookkeepers).

- Common unit: `MÄ` = value of one standard meal. `refRate[X]` = how many MÄ one X-credit is worth. Converting X→Y: `out = in * refRate[X] / refRate[Y] * (1 − spread)`.
- The reference rate floats toward the market-implied value each tick: `refRate[X] *= 1 + k * (demand − supply) / (demand + supply + eps)`, clamped (e.g. ±5 %/day). Over-issue of X-credits raises `supply` and lowers the rate, which is the natural brake [Beach: "fluid, self-stabilizing"].
- `spread` (default 2 %) is kept by the desk and **destroyed**.
- `dailyLimit` per person/business (default 50 MÄ) and a `blocked` switch (council can pause conversion).
- A level cannot buy from outside by printing: payment needs real value delivered (labour, harvest, repair); printing only lowers the rate.

**Grants from above [Beach ch. 40]:** parent council can issue its own credits to a child council's budget account for distribution. The child may spend them by its own priorities or the parent's stated aims. Log as `grant`.

**Idle resources rule [Beach ch. 40]:** if a council observes idle labour or goods and no grant arrives, it issues its own credits to employ them (the rule engine does this, §8).

---

## 5. Budgets (Haushaltstitel) and priorities

Beach's order [ch. 42]: 001 security, 002 food (farmers first), 003 full employment, 004 school (education budget on each child's account), 005 security service and fire protection, 006 elder care, 007 medical, 008 businesses (loans by rank of community priorities); last but never forgotten: justice and moral state of the community.

```ts
type BudgetTitle = "security"|"food"|"employment"|"education"|"fire"|"elderCare"|"medical"|"business"|"allowance";
interface Budget { title: BudgetTitle; monthlyAmount: number; spent: number; accountKind: "A"|"B"|"C"|"E"; }
```

Rules:

1. At month start the council issues `monthlyIssue` and splits it by `budgetShares` (unspent amounts lapse or decay).
2. **Elder care:** carers (task `elderCare`) are paid from the elderCare budget in the level's credits and can hire helpers. Money cannot be the binding limit (the council can issue more); the limit is **carer hours**. If `carerHours < demandHours`: record `unmetCare` and raise the care wage rate or recruit/train; do not just issue more.
3. **Education:** each child account (kind C) receives an education budget monthly; parents pay approved teachers. A teacher produces education units per hour; children accumulate skill.
4. **Food:** farmers are paid first and have the entitlement, right and responsibility to issue credits themselves for hiring labour [Beach ch. 27]: `farmer.issue(amount)` up to their dispo. Farmers have first priority for fuel in rationing [Beach ch. 27].
5. **Security/fire:** the council appoints a head with a budget; wages are credits.
6. **Rationing first, price second:** credits alone do not decide who gets scarce goods [Beach ch. 28].

Tools of steering [Beach ch. 43], each available as a council action: allocation, grants/subsidies, rationing, remuneration/price lists, licensing (e.g. only licensed scavenging teams), demurrage, loans.

---

## 6. Creation and destruction

**Creation (own level only):**

- wages for recognised work (council or budget holders pay);
- welcome money, basic allocation, budget payments (gratuitous for children, elderly, disabled, trusted entrepreneurs) [Beach ch. 39];
- loans (§7); farmer self-issuance up to dispo;
- overdraft up to `dispoLimit`: a person with a limit can spend into the minus [Beach ch. 39, 40];
- compensation for requisition (§10).

**Destruction:**

- demurrage (negative interest), monthly: `balance −= rate * max(0, balance − exemption)`, skipped for exempt account kinds; credits are destroyed, not redistributed [Beach ch. 42];
- loan repayment (credits flow back and are destroyed);
- exchange spread;
- confiscation of excessive holdings (rare, not allowed on the emergency path) [Beach ch. 40].
- Writing off a loan changes no balances; it only clears the claim.

**Three limits [Beach ch. 40]** – these inform the rule engine, they are not a hard cap:

1. Resources: issuance beyond real stock and production raises prices (inflation).
2. Capacity to use credits: hoarding or refusing "handouts" leaves labour idle (deflation-like). There should never be unemployed labour.
3. Redistribution: tasks for children, old and disabled need labour; without labour, extra credits are inflationary.

**Prices:** choose one and document it: (a) `price = basePrice * (circulation / realValueMA)^elasticity` clamped, or (b) emergent: sellers adjust markups by stock and demand. Provide a switch.

---

## 7. Loans, write-off, jubilee

```ts
interface Loan {
  id: string; debtor: string; amount: number; outstanding: number;
  issuedDay: number; dueDay: number; purpose: BudgetTitle | "farm" | "workshop" | "overdraft";
  status: "open"|"deferred"|"partlyForgiven"|"forgiven"|"repaid";
}
```

- **Application and decision:** applications are ranked by the priority order (§5); approval by majority; credits are issued to the debtor's wallet in the council's level. Interest is always 0 [Beach ch. 39].
- **Repayment** from income; repaid credits are destroyed. Deferral on request.
- **Default** (failed harvest, failed business): the council decides `forgiveShare`; the forgiven part is written off. Afterwards it decides whether the debtor may borrow again (`riskTolerance`) and a mentor is assigned. Policy: support and encourage more use, do not punish [Beach ch. 40, 42].
- **Jubilee:** council action `jubilee(scope)` marks all open loans in scope as forgiven [Beach ch. 37]. Needs the full procedure (not emergency); appeal possible.
- **Dispo** = automatic loan: balance down to `−dispoLimit`.

---

## 8. Parameter changes during a run

**Procedure [design, modelled on Beach's eight consultation steps]:**

1. Proposal (rule engine, scenario script or member event).
2. Decision by simple majority of the council; model votes as deterministic acceptance for rule-engine proposals, optionally as probabilities.
3. Entry in `pending` with `effectiveDay = today + noticeDays` (default 7; no surprises).
4. `sunsetDay = effectiveDay + sunsetDays` (default 90); then renew by a new decision or revert. Maximum 3 years in any case [Beach ch. 43].
5. Written to `log`: day, parameter, old, new, reason.
6. **Emergency path:** a two-thirds majority may change `allowanceAmount` and `budgetShares` immediately; it reverts after 7 days unless confirmed. **Not allowed:** demurrage, requisition prices, jubilee.
7. **Appeal:** any member may appeal to the council and then the parent council [Beach ch. 40]; `appeal(change)` with a success probability; the parent can annul.

**Rule engine (monthly):** compute indicators (§12) and evaluate rules in order; each rule that fires creates a proposal. Defaults (tunable):

| Indicator | Condition | Proposal |
|---|---|---|
| `hungerShare` | > 5 % | allowanceAmount ×1.25; budgetShares.food +0.05; rationing on; consider requisition |
| `hoardShare` | > 20 % | demurrageRate +0.01 (max 0.10); demurrageExemption ×0.9 |
| `inflation` | > 3 %/month and circulation/realValueMA rising | monthlyIssue ×0.9; dispoAdult ×0.9; demurrageRate +0.01 |
| `idleLabourShare` | > 10 % | monthlyIssue ×1.1 directed to employment/business; loan approvals up |
| `unmetCareShare` | > 0 | wageRates.elderCare ×1.1 and training (not more issuance) |
| `ownRateDrop` | own credits lose > 15 % in 3 months vs reference | exchange.dailyLimit ×0.5; monthlyIssue ×0.9 |
| `defaultShare` (business loans) | > 30 % | defaultForgiveShare 0.5 and mentoring; slightly tighter approvals |
| calm | all indicators green 3 months | relax: demurrage −0.01; allowance back toward baseline |

Hysteresis: a parameter changes at most once per 30 days. Rules can be switched off per scenario to compare **fixed parameters** with **adaptive councils**.

---

## 9. Trust

`trust` per level in [0,1]: falls with arbitrary behaviour (many parameter changes per month, emergency use, confiscation without notice, visible fraud); rises with stability, delivered budgets and transparent logs. Trust scales the willingness to hold credits: low trust raises hoarding, barter and use of other levels' credits. This is the sim hook for Beach's "not whimsical" warning [Beach ch. 40].

---

## 10. Scarce goods from outside or above

Goods: fuel, books, hardware, medicine, seed (extend). A **procurement** follows the book's steps (8.13): need → priority check → find supplier → price in the supplier's level credits → resolution → exchange → delivery and rationed distribution → report.

```ts
interface ProcurementOrder {
  id: string; council: string; good: Good; qty: number; neededByDay: number;
  supplierLevel: Level | "external"; priceInSupplierCredits: number;
  state: "request"|"priced"|"approved"|"exchanged"|"delivered"|"failed";
}
```

- **Supplier at a higher level** (e.g. textbooks at L3): priced in L3-credits; the buyer exchanges L1→L3 at the desk. Book example: 120 L1-credits → 20 L3-credits (6:1).
- **External supplier** (fuel, hardware): open whether they accept any LERN credits. Model `externalAcceptsMinLevel` (scenario parameter: 1..4 or "never") and an `externalBarter` option paying with goods (harvest) or services. Mark such runs as assumption.
- **Delivery:** distribute by ration, not by wealth; farmers first for fuel [Beach ch. 27].
- **Failure:** not enough credits of the needed level, or no acceptance → order fails; the council can try barter or cut demand.
- **Requisition with compensation [Robert]:** council claims stock/land in an emergency; owner is paid per public price list in the **claiming level's credits** (book 8.9). Compensation is an issuance (counted in `created`).

---

## 11. Per-tick algorithm (1 tick = 1 day)

```js
function tick(world) {
  world.day++;
  for (const c of world.councils) {
    applyPendingChanges(c);          // notice period, sunset, emergency revert
    if (isMonthStart(world.day)) {
      issueMonthlyBudgets(c);        // creation
      payAllowance(c);               // per allowanceIntervalDays
      applyDemurrage(c);             // destruction
      updateExchangeRates(c);
      const ind = computeIndicators(c);
      runRuleEngine(c, ind);         // proposals -> decisions
    }
  }
  assignWork(world);                 // council assigns labour; idle share tracked
  produce(world);                    // meals, fuel, care hours, teaching
  payWages(world);                   // creation
  ration(world);                     // rationing before price
  tradeAndPay(world);                // lower-level credits first
  procurement(world);                // outside/above purchases with exchange
  serviceLoans(world);               // repayments, defaults, forgiveness
  assertLedger(world);               // circulation == created - destroyed per level
  logMetrics(world);
}
```

---

## 12. Metrics to log (daily series, monthly summary)

Per level X and per council:

- `circulation[X]`, `created[X]`, `destroyed[X]` (cumulative and per month), split by reason: wage, allowance, welcome, loan, overdraft, grant, compensation, demurrage, repayment, spread, confiscation.
- `priceIndex[X]`, `inflation[X]`, `mealPrice[X]`.
- Employment: `employedShare`, `idleLabourShare`, `idleLabourHours`.
- Well-being: `mealsPerCapita`, `hungerShare`, `unmetCareShare`, education progress.
- Distribution: `gini` of wealth in MÄ, `hoardShare`, share of people in overdraft, mean overdraft.
- Debt: loans open/deferred/forgiven (count, volume), default rate, forgiven volume, jubilee events.
- Exchange: `refRate[a→b]`, daily volume, spread destroyed, share of payments in non-local credits, blocked conversions.
- Procurement: orders, success rate, lead time, cost in MÄ and in credits per level.
- Governance: parameter changes per council per month, emergency changes, appeals and outcomes, `trust[X]`.
- Time to level: days until the first L2, L3, L4 council forms (the sim's purpose ends at L4).

Log format: JSON lines. Metrics: `{day, level, council, metric, value}`. Decisions: `{day, council, param, old, new, reason, path, sunsetDay}` with path "normal" or "emergency".

---

## 13. Scenario defaults (starting guesses)

| Parameter | Default (L1) | Notes |
|---|---|---|
| welcomeAmount | 50 credits | about 10 meals at 5 credits per meal |
| allowanceAmount | 30 per month (children half) | tune against hunger |
| allowanceIntervalDays | 30 | |
| demurrageRatePerMonth | 0 at start | test 0, 2, 5, 10 % |
| demurrageExemption | 100 credits | |
| dispoAdult / Child / Business | 50 / 0 / 200 credits | council sets |
| loan interest | 0 | fixed |
| defaultForgiveShare | 0.5 | |
| exchange spread / dailyLimit | 2 % / 50 MÄ | |
| noticeDays / sunsetDays | 7 / 90 | |
| emergency majority | two thirds | |

Price unit: 1 standard meal = 1 MÄ = 5 L1-credits. Initial refRates so that 1 L2-credit ≈ 3 L1-credits, 1 L3 ≈ 6 L1, 1 L4 ≈ 12 L1 (book example 6:1 for L3); they float afterwards.

Experiments:

1. Fixed parameters vs adaptive councils (rule engine off/on).
2. Demurrage 0/2/5/10 % under hoarding shocks.
3. Allowance 0 / 10 / 30 under a food shock.
4. Over-issue in one L1: rate decline and effect on buying books/fuel.
5. Loan defaults and jubilee: enterprise formation and trust.
6. Elder-care demand growth: money never short, labour short.
7. External supplier accepts L4 only vs never.

---

## 14. Open items (make configurable, do not hard-code)

- Name of the overall currency (code says "credits").
- Format and meaning of Robert's "F9 report" files (intended as input for the money simulation).
- Exchange mechanism and reference-rate formula (§4 is a proposal).
- Whether external suppliers accept LERN credits at all (§10).
- Parameter values (welcome, allowance, demurrage, dispo, price lists).
- Whether balances are visible to all or only to the member and bookkeepers.

---

## 15. Source map

| Topic | Source |
|---|---|
| Money as entitlement, fiat, local credits per level, Gresham, floating rates, cheques cleared at the issuing level, no limits from above | Beach ch. 39 |
| Authority to create entitlement, three limits, saving, time-dating, confiscation, debt tolerance and forgiveness, ID number and limit, appeal | Beach ch. 40 |
| Community list, account kinds A–E, transaction register | Beach ch. 41 |
| Council agenda 001–008, demurrage example 10 %/month, destroying money, write-off | Beach ch. 42 |
| Tools (grants, subsidies, rationing, licensing), sunset within 3 years | Beach ch. 43 |
| Farmers issue credits, fuel priority | Beach ch. 27 |
| Credits alone do not decide scarce resources; hoarders, rationing | Beach ch. 28, 29, 37 |
| Scouts and traders licensed and rewarded; barter inadequate | Beach ch. 19, 22 |
| Jubilee | Beach ch. 37 |
| Welcome money, basic allocation, dispo naming, exchange for scarce goods, parameters by council, L8 ≈ €/USD scale | Robert |
