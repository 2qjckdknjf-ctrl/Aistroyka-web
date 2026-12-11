import { describe, expect, it, vi } from "vitest";
import { checkoutRequest } from "./checkout-request";
function fixture() {
  let row: any = null;
  const db = { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row ? structuredClone(row) : null }) }) }),
    upsert: async (value: any) => { if (!row) row = value; return {}; },
    update: (value: any) => ({ eq: () => ({ eq: async (_key: string, id: string) => { if (row?.request_id === id) Object.assign(row, value); return {}; } }) }),
    delete: () => ({ eq: () => ({ eq: async (_key: string, id: string) => { if (row?.request_id === id) row = null; return {}; } }) }),
  }) } as any;
  const sessions = new Map<string, any>();
  const create = vi.fn(async (_params: any, options: any) => {
    if (!sessions.has(options.idempotencyKey)) sessions.set(options.idempotencyKey,{ id: `cs_${sessions.size}`, status:"open",url:"https://checkout.stripe.com/fixture" });
    return sessions.get(options.idempotencyKey);
  });
  const retrieve = vi.fn(async (id: string) => [...sessions.values()].find(s => s.id === id));
  const expire = vi.fn(async (id: string) => { const session=await retrieve(id); session.status="expired"; return session; });
  const stripe = { checkout: {sessions:{create,retrieve,expire}}, subscriptions:{retrieve:vi.fn(async()=>({status:"active"}))} } as any;
  return {db,stripe,create,expire,sessions};
}
const params = {mode:"subscription" as const,customer:"cus_fixture",line_items:[{price:"price_fixture",quantity:1}]};
describe("durable checkout", () => {
  it("concurrent requests use one Stripe idempotency key and one session", async () => {
    const f=fixture();
    const results=await Promise.all([checkoutRequest(f.db,f.stripe,"tenant",params),checkoutRequest(f.db,f.stripe,"tenant",params)]);
    expect(results[0].id).toBe(results[1].id);expect(f.sessions.size).toBe(1);
    expect(new Set(f.create.mock.calls.map(c=>c[1].idempotencyKey)).size).toBe(1);
  });
  it("reuses an open checkout rather than creating another purchase", async () => {
    const f=fixture();await checkoutRequest(f.db,f.stripe,"tenant",params);await checkoutRequest(f.db,f.stripe,"tenant",params);
    expect(f.create).toHaveBeenCalledTimes(1);
  });
  it("expires the previous checkout before a different plan can be purchased", async () => {
    const f=fixture();await checkoutRequest(f.db,f.stripe,"tenant",params);
    await checkoutRequest(f.db,f.stripe,"tenant",{...params,line_items:[{price:"price_team",quantity:1}]});
    expect(f.expire).toHaveBeenCalledWith("cs_0");expect(f.sessions.size).toBe(2);
    expect([...f.sessions.values()].filter(s=>s.status==="open")).toHaveLength(1);
  });
  it("does not replace a completed checkout while webhook delivery is pending", async () => {
    const f=fixture();const session=await checkoutRequest(f.db,f.stripe,"tenant",params);session.status="complete";session.subscription="sub_fixture";
    await expect(checkoutRequest(f.db,f.stripe,"tenant",params)).rejects.toThrow("synchronized");expect(f.create).toHaveBeenCalledTimes(1);
  });
});
