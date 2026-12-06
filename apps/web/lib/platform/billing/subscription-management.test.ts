import { beforeEach, describe, expect, it, vi } from "vitest";
import { manageSubscription, subscriptionSelection } from "./subscription-management";
vi.mock("./billing-change-store", () => ({
  getBillingChange: (...args: unknown[]) => m.operation(...args),
  claimBillingChange: async () => ({ schedule_id: null }),
  recordSchedule: async () => {},
  finishBillingChange: (...args: unknown[]) => m.finish(...args),
  retireStaleBillingChange: async () => {},
}));
const m = vi.hoisted(() => ({ retrieve: vi.fn(), price: vi.fn(), upcoming: vi.fn(), update: vi.fn(), createSchedule: vi.fn(), updateSchedule: vi.fn(), billing: vi.fn(), reserve: vi.fn(), operation: vi.fn(), finish: vi.fn(), retrieveSchedule: vi.fn() }));
vi.mock("./stripe.client", () => ({ getStripeClient: () => ({ subscriptions: { retrieve: m.retrieve, update: m.update }, prices: { retrieve: m.price }, invoices: { retrieveUpcoming: m.upcoming }, subscriptionSchedules: { retrieve: m.retrieveSchedule, create: m.createSchedule, update: m.updateSchedule } }) }));
vi.mock("./billing.service", () => ({ getBillingCustomer: m.billing }));
const price = (id: string, amount: number, plan_code?: string) => ({ id, active: true, currency: "eur", unit_amount: amount, metadata: { plan_code }, recurring: { interval: "month", interval_count: 1 } });
function subscription() { return { id: "sub_a", customer: "cus_a", status: "active", metadata: { tenant_id: "tenant-a" }, current_period_start: 100, current_period_end: 200, automatic_tax: { enabled: true }, items: { data: [{ id: "si_a", price: price("price_starter", 8900,"client_personal"), quantity: 1 }] } }; }
function db(used = 2) { return { from: (table: string) => ({
  select: () => ({ eq: () => table === "tenants" ? { single: async () => ({ data: { user_id: "u0" } }) } : Promise.resolve({ data: Array.from({length:used},(_,i)=>({user_id:`u${i}`})) }) }),
  update: () => ({ eq: () => ({ in: () => ({ select: () => ({ maybeSingle: m.reserve }) }) }) }),
}) } as any; }
beforeEach(() => {
 vi.resetAllMocks();
 m.operation.mockResolvedValue(null);
 process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY = "price_starter";
 process.env.STRIPE_PRICE_TEAM_CONTRACTOR_MONTHLY = "price_team";
 process.env.STRIPE_PRICE_EXTRA_USERS_MONTHLY = "price_extra";
 m.billing.mockResolvedValue({ stripe_customer_id: "cus_a", stripe_subscription_id: "sub_a" });
 m.retrieve.mockResolvedValue(subscription());
 m.price.mockImplementation(async (id: string) => price(id,id === "price_team" ? 34900 : id === "price_extra" ? 2900 : 8900));
 m.upcoming.mockResolvedValue({ amount_due: 12100 });
 m.update.mockResolvedValue({ pending_update: { expires_at: 300 }, latest_invoice: { hosted_invoice_url: "https://invoice.stripe.com/test" } });
 m.reserve.mockResolvedValue({ data: { tenant_id: "tenant-a" }, error: null });
 m.createSchedule.mockResolvedValue({ id: "sched_a" }); m.updateSchedule.mockResolvedValue({});
});
describe("subscription changes", () => {
 it("previews without charging, then uses payment-gated expansion", async () => {
  const input = { plan: "team", extraSeats: 2 };
  const quote = await manageSubscription(db(),"tenant-a",input);
  expect(quote).toMatchObject({ recurringNet: 40700, seats: 22, dueNow: 12100, scheduled: false });
  expect(m.update).not.toHaveBeenCalled();
  const result = await manageSubscription(db(),"tenant-a",{...input, confirm:true,revision:quote.revision});
  expect(m.update).toHaveBeenCalledWith("sub_a",expect.objectContaining({ payment_behavior:"pending_if_incomplete",proration_behavior:"always_invoice",items: [{id:"si_a",price:"price_team",quantity:1},{price:"price_extra",quantity:2}] }),expect.anything());
  expect(result).toMatchObject({ pending: true, url:"https://invoice.stripe.com/test" });
 });
 it("uses distinct Stripe idempotency keys for different target selections", async () => {
  const quoteA = await manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:0});
  await manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:0,confirm:true,revision:quoteA.revision});
  const keyA = m.update.mock.calls[0][2].idempotencyKey as string;
  m.update.mockClear();
  const quoteB = await manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:1});
  await manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:1,confirm:true,revision:quoteB.revision});
  const keyB = m.update.mock.calls[0][2].idempotencyKey as string;
  expect(keyA).toMatch(/^billing-change-/);
  expect(keyB).toMatch(/^billing-change-/);
  expect(keyA).not.toEqual(keyB);
 });
 it("recovers an applied expansion after the response was lost without charging again", async () => {
  const input = {plan:"team",extraSeats:0};
  const quote = await manageSubscription(db(),"tenant-a",input);
  m.operation.mockResolvedValue({revision:quote.revision});
  const applied = subscription(); applied.items.data[0].price = price("price_team",34900,"team_contractor");
  m.retrieve.mockResolvedValue(applied);
  expect(await manageSubscription(db(),"tenant-a",{...input,confirm:true,revision:quote.revision})).toMatchObject({pending:false});
  expect(m.update).not.toHaveBeenCalled(); expect(m.finish).toHaveBeenCalled();
 });
 it("resumes an interrupted schedule without creating another", async () => {
  const sub = subscription();sub.items.data[0].price=price("price_team",34900,"team_contractor");m.retrieve.mockResolvedValue(sub);
  const input={plan:"starter",extraSeats:0};const quote=await manageSubscription(db(),"tenant-a",input);
  m.operation.mockResolvedValue({revision:quote.revision});
  m.retrieve.mockResolvedValue({...sub,schedule:"sched_a"});m.retrieveSchedule.mockResolvedValue({id:"sched_a"});
  await manageSubscription(db(),"tenant-a",{...input,confirm:true,revision:quote.revision});
  expect(m.createSchedule).not.toHaveBeenCalled();expect(m.updateSchedule).toHaveBeenCalled();
 });
 it("blocks tenant mismatch before exposing subscription details", async () => {
  m.retrieve.mockResolvedValue({...subscription(),customer:"cus_other"});
  await expect(manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:0})).rejects.toThrow("billing_mismatch");
 });
 it("rejects occupied-seat reduction before a Stripe write", async () => {
  const sub = subscription(); sub.items.data[0].price = price("price_team",34900,"team_contractor");m.retrieve.mockResolvedValue(sub);
  await expect(manageSubscription(db(5),"tenant-a",{plan:"starter",extraSeats:0})).rejects.toThrow("seats_in_use");
  expect(m.createSchedule).not.toHaveBeenCalled();
 });
 it("schedules reductions without prorating the current period", async () => {
  const sub = subscription();sub.items.data[0].price=price("price_team",34900,"team_contractor");m.retrieve.mockResolvedValue(sub);
  const input={plan:"starter",extraSeats:1};const quote=await manageSubscription(db(),"tenant-a",input);
  expect(quote).toMatchObject({scheduled:true,dueNow:0,effectiveAt:200});
  await manageSubscription(db(),"tenant-a",{...input,confirm:true,revision:quote.revision});
  expect(m.updateSchedule).toHaveBeenCalledWith("sched_a",expect.objectContaining({proration_behavior:"none",end_behavior:"release"}),expect.anything());
  expect(m.update).not.toHaveBeenCalled();
 });
 it("does not schedule if an invitation took the last seat during confirmation", async () => {
  const sub = subscription();sub.items.data[0].price=price("price_team",34900,"team_contractor");m.retrieve.mockResolvedValue(sub);
  const input={plan:"starter",extraSeats:0};const quote=await manageSubscription(db(),"tenant-a",input);
  m.reserve.mockResolvedValue({error:{message:"billing_seat_limit"}});
  await expect(manageSubscription(db(),"tenant-a",{...input,confirm:true,revision:quote.revision})).rejects.toThrow("seats_in_use");
  expect(m.createSchedule).not.toHaveBeenCalled();
  expect(m.finish).toHaveBeenCalled();
 });
 it("rejects stale confirmation and invalid quantity", async () => {
  await expect(manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:0,confirm:true,revision:"old"})).rejects.toThrow("selection_expired");
  await expect(manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:0.5})).rejects.toThrow("invalid_selection");
 });
 it("does not overwrite pending payments or schedules", async () => {
  m.retrieve.mockResolvedValue({...subscription(),pending_update:{expires_at:300}});
  await expect(manageSubscription(db(),"tenant-a",{plan:"team",extraSeats:0})).rejects.toThrow("subscription_change_pending");
 });
 it("rejects multiple base items rather than silently deleting charges", () => {
  const sub=subscription();sub.items.data.push({...sub.items.data[0],id:"si_b"});
  expect(()=>subscriptionSelection(sub as any)).toThrow("unsupported_subscription");
 });
});
