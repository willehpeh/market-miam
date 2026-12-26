# Admin app — plan

The operator console: `admin-frontend`, a static app at `admin.marketmiam.fr`, over operator routes
in `api` under `/api/ops` (ADR 0059). It replaced `admin-api`, a local tool with no sign-in, retired
on 2026-11-01, and it is the ops surface `NEXT_BEHAVIOURS.md` waited on for erasure, rebuilds and the Auth0 delete.

## Auth0, outside the repo

Set up 2026-10-31 and 2026-11-01 on the `willalexander.eu.auth0.com` tenant:

- **Market Miam Ops**, an API with identifier `https://api.marketmiam.fr/ops`: RBAC on, permissions
  in the access token, one permission, `operate`. User-delegated access per app (Market Miam Admin
  only); no client access.
- **Operator**, a role with the `operate` permission, given to the owner's GitHub user.
- **Market Miam Admin**, a single-page application: GitHub its only connection; callback, logout
  and web-origin URLs `https://admin.marketmiam.fr` and `http://localhost:4300`.
- **GitHub**, a social connection with its own GitHub OAuth app, enabled on the admin app only.
- **The post-login Action**: an admin-app login must come through GitHub with the Operator role, or
  it is refused, and it gets no `vendorId`; vendor claims are minted for the vendor app only.

Still to check: the Ops API's token lifetime (an hour or less), *Implicit* off on the admin app,
the *API Explorer* and test applications deleted, and the *Management* application down to
`read:users`, `create:users` and `delete:users` (slices 1, 4 and 5). The Action's code is not in the repo yet: slice 4 changed it in Auth0, and it comes
in once the owner pastes it, deployed from then on from the owner's machine with the Auth0 CLI.

## Slices

**0. Walking skeleton — live since 2026-11-01** at `admin.marketmiam.fr`, checked by signing in
with GitHub on the deployed site. `GET /api/ops/whoami` returned the operator's Auth0 id behind
`OperatorAuthGuard`, and the admin app signed in through GitHub and showed it; slice 4 retired the
route, the account list answering the same question. A static Render service with a strict CSP
serves the app. Specs: the operator verifier against real RS256 tokens (audience,
issuer, expiry, subject, the `operate` permission), the guard's 401/403, the route, and a sweep that
requests every `ops/` route anonymously.

**1. Account list — built.** Moves `admin-api`'s one feature. `GET /api/ops/accounts` lists every
Auth0 account with its `vendorId` and the subdomain assigned to its vendor, ordered by email; the admin
app shows it at sign-in, each storefront linked, and says so if the api refuses the sign-in.
The Management API client (`Auth0Accounts`, `read:users` only) keeps its token until a minute
before expiry and shares it between lists started together, since Auth0 meters those tokens; it is
specced against a fake Auth0 on a local port. Subdomains come through
`SubdomainRegistry.assignments()`, specced in memory and on Postgres, instead of raw SQL. Going live
needs the Management app's `AUTH0_MGMT_CLIENT_ID` and `AUTH0_MGMT_CLIENT_SECRET` on Render first:
the api will not start without them.

**2. Retire `admin-api` — done 2026-11-01.** The app is deleted, with its debug configuration,
its `tools/test-all.mjs` entry and its layer in the test map. The README and `MARKET_MIAM.md` no
longer list it, `EVENT-SOURCING-ARCHITECTURE.md` §10.5 loses its first gap (wrong besides: the app
never wrote anything), and ADR 0029 is amended. Left to the owner: delete the local
`apps/admin-api/.env`, which held the Management secret and the production database's address, and
narrow the database's external access on Render (no `ipAllowList` in `render.yaml` today), keeping
whatever psql access the owner still wants.

**3. Assign a subdomain — built 2026-11-14** (ADR 0065). Ends the hand-written SQL every new
vendor waits on (ADR 0032).

- **Domain.** `AssignSubdomain` raises `VendorSubdomainAssigned { vendorId, subdomain,
  assignedAt }`, its `subdomain` added to `vendor-personal-data-fields.ts`. A `Subdomain` value object
  lower-cases the name and refuses one that is not a DNS label of 3 to 63 characters, or is
  reserved: `admin`, `api`, `app`, `www`, `mail`, `staging`, `status`. The name is a fact beside
  the vendor's lifecycle, held as a `VendorSubdomain`: given once, and the same name again
  records it only if no event has. `AssignSubdomainHandler` registers the name and appends the
  event in one unit of work, the first command to run in one.
- **Registry.** `register` on `SubdomainRegistry` answers `claimed`, `already-theirs`, `taken` or
  `has-another`. On Postgres it inserts with `ON CONFLICT DO NOTHING`, since a raised unique
  violation would abort the transaction.
- **Route.** `PUT /api/ops/vendors/:vendorId/subdomain { subdomain }` answers 204, the operator's
  Auth0 id in the event's metadata; 409 to a name another vendor has, or a vendor with one
  already; 400 to a malformed or reserved name, or a vendor unknown or erased. One exception
  filter on the ops controller answers its 409s and the invitation's.
- **Admin app** (ADR 0061). A field and an *Assign* button on each row with a `vendorId` and no
  subdomain, invited rows included, a dumb form per row. Every *Assign* is held while an
  assignment is in flight. An accepted one shows the address at once, in lower case, beside
  *invited* on an invitation's row. A refused one says why beside the row, the name kept in its
  field: taken (409), not a subdomain a storefront can have (400), or not assigned. Refusals are
  told by status alone, as the invitation's are, so the two 409s share a message. Rows are
  tracked by `vendorId`, then email, so a name typed in one stays with its vendor as rows join.
- **Specs.** The handler against ADR 0065's table, the malformed and reserved names parametrised;
  every host `render.yaml` names reserved; the Postgres registry's four answers; the subdomain
  encrypted at rest; the route's 204, metadata, 409s and 400s; the vendor's lifecycle on
  Postgres, assigning through the route in place of SQL; the assignment feature, the accounts it
  fills in, and the page.

Going live: push, then deploy `api` and `admin-frontend` on Render by hand, in that order: the
push's last commit touched only docs, and Render's build filters read only the last commit.
Subdomains assigned by SQL before it have no event; assigning a vendor the name they have records
it, and changes nothing else.

**4. Invite a vendor — built 2026-11-14, ahead of slice 3** (the owner's call, 2026-11-02; ADR 0060).
Ends creating vendors by hand in the Auth0 Dashboard, and makes Market Miam invitation-only.

- **Domain** (`packages/market-days`). `InviteVendor` raises `VendorInvited { vendorId, invitedAt,
  email }`, first on the vendor's stream, its `email` added to `vendor-personal-data-fields.ts`. `Vendor`
  gains an *invited* state: inviting again is a no-op, `register` works from it as from a new
  stream, and `erase` accepts it. The vendor app's registration on first load stays: it is the
  vendor taking up the invitation.
- **Route.** `POST /api/ops/vendors { email }` lower-cases the address, as Auth0 keeps it, looks it
  up (`read:users`) and refuses it with a 409 if any account has it, the owner's GitHub address
  included: a plus alias of it serves for trying the vendor app. An address Auth0 finds malformed
  fails the lookup with a 400, and the route refuses it with a 400, as `Email` refuses a typo it
  catches itself. It then mints the `vendorId`, sends
  `InviteVendor` and answers 202 with the id. The operator's Auth0 id reaches the event's metadata
  on the request's lineage: `OperatorLineageInterceptor`, on the ops controller beside its guard,
  extends it on every operator route, so later operator writes carry it without asking.
- **Processor.** `OpensVendorAccounts`, on `VendorInvited`, asks the `VendorAccounts` port to open
  the account (`openFor`, answering `open`, `email-in-use` or `email-refused`). Its Auth0 adapter
  creates the user on the `email` connection with the `vendorId` in `app_metadata` (`create:users`,
  and the connection enabled for the Management application), beside `Auth0Accounts` and sharing
  its token. Auth0 emails the vendor as the account opens, and nothing stops it: the tenant's
  passwordless email template makes that email the invitation (ADR 0060). A refusal it cannot act on names Auth0's
  status and error code, never its message. Auth0 keeps emails unique, and checks them more
  strictly than `Email`: on `email-in-use`, an invitation that lost a race for its address, or
  `email-refused`, an address Auth0 finds malformed, the processor sends `EraseVendor` for it. A
  vendor erased in the meantime is skipped. Any other failure retries, and `/api/health` reports it.
- **Admin app** (ADR 0061). An email field and an *Invite* button above the account list, disabled
  while it sends, made for a phone first. The page is the smart component, over three facades on
  NgRx: the sign-in, the accounts and the invitations. The invitation facade sends the address and
  reports sending, the address it went to, or why it did not go: the address is in use (409),
  refused (400), or the invitation was not sent. A sent invitation joins the list at once, marked
  *invited* under the `vendorId` the api minted, until the next load brings the account the
  processor opened. The page loads the list at each sign-in; a 401 or 403 there says the api
  refused the sign-in, and nothing else is offered. `GET /api/ops/whoami` is retired, its one use
  covered. The form and the list are dumb.
- **Specs.** The aggregate's states (ADR 0060's table); the route's 202, 409 and metadata, with the
  anonymous sweep covering its guard; the processor against `InMemoryVendorAccounts`; the
  `VendorAccounts` contract, run against the in-memory adapter and the Auth0 adapter, which also
  runs against the fake Auth0 server as `Auth0Accounts` does; `VendorInvited`'s email encrypted at
  rest; the page through a page object against fake facades, rendering the form and the list; the
  accounts and invitation features from facade to `HttpTestingController`, together for the
  invited row; the sign-in from facade to a fake `Auth`.

Progress. By 2026-11-13: the domain, the `VendorAccounts` port with its contract, and
`OpensVendorAccounts`. `Auth0VendorAccounts` runs the contract against FakeAuth0, and by hand
against a test tenant (`npx nx test:tenant api`). The api wires them per profile:
`Auth0AccountsModule` outside development, one Management API client shared by both Auth0 adapters,
and `DevelopmentAccountsModule` in memory. Then the route. 2026-11-14: the admin app on ADR 0061's
layering, whoami retired, and the spec pinning `VendorInvited`'s email encrypted at rest.

Going live, in this order, by the owner:

1. Give the Management application `create:users`, enable the `email` connection for it, then
   deploy. *Done: `create:users` given 2026-11-13, the slice deployed 2026-11-14, and the
   connection enabled the same day, after the first invitation stalled on Auth0's 400 without it.*
2. In the account list, find vendor accounts with no `vendorId`: made by hand and never signed in.
   Delete each in Auth0 and invite it again from the admin app. *Done by the owner, 2026-11-14.*
3. Change the post-login Action to stop minting `vendorId`s and to refuse a vendor-app login
   without one. *Done in Auth0 by the owner. Its code is still to come into the repo: the owner
   pastes it.*
4. Turn on *Disable Sign Ups* on the `email` connection. *Done by the owner, 2026-11-14.*
5. Make the passwordless email template tell the invitation from a sign-in by `application.name`
   (ADR 0060): from the Management application, the invitation, pointing at `app.marketmiam.fr`
   with no link; otherwise the sign-in email as it is. Then decide whether the vendor privacy
   policy needs a line for the invitation email. *Done by the owner, 2026-11-14.*

**5. Erase a vendor — built 2026-11-14** (ADR 0063). Ends deleting erased vendors' Auth0 users by
hand.

- **Domain.** `VendorAccountOpened` and `VendorAccountClosed`, with no personal data, record when
  the vendor's account opened and closed. The account is a fact beside the vendor's lifecycle,
  held as an `AccountState`; each `VendorState` answers its own row of ADR 0063's table.
- **Processors.** `ClosesVendorAccounts`, on `VendorErased`, closes the account through the
  `VendorAccounts` port and sends `RecordVendorAccountClosed`. `OpensVendorAccounts` sends
  `RecordVendorAccountOpened` when it opens one. The Auth0 adapter finds the user by `vendorId`,
  never by email, and deletes only an exact match (`read:users`, `delete:users`): an invitation
  erased for a taken address shares it with another vendor's account, and Auth0's search is
  full-text.
- **Route.** `POST /api/ops/vendors/:vendorId/erasure` sends `EraseVendor` and answers 202, the
  operator's Auth0 id in the event's metadata; a vendor never invited or registered gets a 400.
- **Admin app.** An *Erase* button on each row with a `vendorId`, which asks *Erase for good?*
  before it sends. Every *Erase* is held while an erasure is in flight, since the effect takes one
  at a time; an accepted erasure marks the row erased until the next load, and a failed one says
  so beside the row.
- **Specs.** The two handlers against ADR 0063's table; both processors; the `VendorAccounts`
  contract's four closing cases, on both adapters and the test tenant; the api's erasure, end to
  end; the route; the erasure feature and the page. The api's operator spec and the admin app's
  account and erasure specs moved to ADR 0064's objects.

Going live, in this order, by the owner:

1. Give the Management application `delete:users`, and the test tenant's Management client too.
2. Push. `ClosesVendorAccounts` reads the log from its start: it closes the accounts of vendors
   erased before it, and records each closed.
3. Run `npx nx test:tenant api` against the test tenant.

*All three done 2026-11-14. `/api/health` answered 200 that evening, `closes-vendor-accounts` with
no failures.*

**6. Rebuild a projection.** A transport for `Subscriptions.rebuild()`. Once built, a projection's failing event can be
set aside too (`docs/archive/DEFERRED.md`).

**7. The events set aside.** A list of what a processor couldn't handle, each to run again or dismiss
(`docs/FAILED-EVENTS-SPECS.md`, specs 16–22). Built before slice 6.

Every write records the operator's Auth0 id in the metadata of what it appends, and asks for
confirmation where it cannot be undone.
