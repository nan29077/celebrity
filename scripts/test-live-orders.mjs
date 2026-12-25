import { strict as assert } from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import ts from "typescript";
// 실제 액션과 시드를 실행하되 인증·캐시를 분리하고 SQLite는 메모리에서만 연다.
const req = createRequire(import.meta.url);
globalThis.fetch = () => {
  throw new Error("Network disabled");
};
const runtime = {
  env: { NODE_ENV: "development" },
  cwd: () => "/in-memory",
  getBuiltinModule(name) {
    assert.equal(name, "node:sqlite");
    return {
      DatabaseSync: class extends DatabaseSync {
        constructor() {
          super(":memory:");
        }
      },
    };
  },
};
let current;
const requireRole = async (role) => {
  assert.equal(current.role, role);
  return current;
};
const cache = new Map([
  [
    "lib/auth",
    {
      getCurrentUser: async () => current,
      requireRole: async (...roles) => {
        assert.ok(roles.includes(current.role));
        return current;
      },
      requireAdmin: () => requireRole("admin"),
      requireBuyer: () => requireRole("buyer"),
      requirePartner: () => requireRole("creator"),
    },
  ],
  ["next/cache", { revalidatePath() {} }],
  [
    "next/navigation",
    {
      redirect(url) {
        throw Object.assign(new Error("Redirect"), { url });
      },
    },
  ],
  ["next/headers", { cookies: async () => assert.fail("No session here") }],
  ["nodemailer", {}],
  ["node:fs", { mkdirSync() {} }],
  ["lib/payment/toss", { cancelToss: async () => assert.fail("Toss disabled") }],
]);
function load(spec, parent = "lib/root") {
  if (spec.startsWith("@/")) spec = spec.slice(2);
  const key = spec.startsWith(".") ? posix.normalize(posix.join(posix.dirname(parent), spec)) : spec;
  if (cache.has(key)) return cache.get(key);
  if (["crypto", "node:crypto", "node:path", "zod"].includes(key)) return req(key);
  if (/^data\/[\w-]+\.json$/.test(key)) return JSON.parse(readFileSync("src/" + key, "utf8"));
  assert.ok(key.startsWith("lib/") && key !== "lib/payment/toss", "unexpected dependency: " + key);
  const code = ts.transpileModule(readFileSync("src/" + key + ".ts", "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const mod = {};
  cache.set(key, mod);
  Function("exports", "require", "process", code)(mod, (id) => load(id, key), runtime);
  return mod;
}
const { getDb, tx, store } = load("./db");
assert.ok(
  store()
    .prepare("PRAGMA database_list")
    .all()
    .every((r) => !r.file),
);
const { buyLiveProductAction: purchase, updateMyOrderAction: update } = load("./actions/order-actions");
const { adminIssueGiftCardsAction: issue } = load("./actions/service-payment-actions");
const { getServicePaymentSettings: settings } = load("./service-payment/core");
const { pointChargeAction: charge } = load("./actions/point-charge-actions");
const { changeOrderStatus } = load("./product-orders");
const { ledgerIssues } = load("./ledger");
const db = store();
const initial = getDb();
const buyer = initial.profiles.find((p) => p.role === "buyer" && p.status === "active");
const admin = initial.profiles.find((p) => p.role === "admin");
const alt = { ...buyer, id: "qa-second-buyer", email: "alternate@local.test" };
const ids = ["drip", "serum", "phones"].map((s) => "live-demo-" + s);
initial.profiles.push(alt);
const brand = settings(initial).gift_card_brands[0];
const baseline = JSON.stringify(initial);
const fd = (input) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(input)) data.set(k, String(v));
  return data;
};
const buyerBalance = (state = getDb()) => state.buyer_wallets.find((w) => w.buyer_id === buyer.id).point_balance;
const source = (d = getDb()) => d.live_broadcasts.find((b) => b.id === ids[0]);
const product = (d = getDb()) => d.products.find((p) => p.id === source(initial).products[0]);
const creator = (d = getDb()) => d.wallets.find((w) => w.user_id === source(initial).creator_id);
const orders = (state = getDb()) =>
  state.product_orders.filter((o) => o.buyer_id === buyer.id && o.broadcast_id === ids[0]);
const commissions = (state = getDb()) =>
  state.wallet_transactions.filter(
    (t) => t.type === "product_commission" && orders(state).some((o) => o.id === t.related_id),
  );
const funds = (state = getDb()) => state.buyer_point_transactions.filter((t) => t.buyer_id === buyer.id);
const initialBalance = buyerBalance(initial);
const initialStock = product(initial).stock;
const total = product(initial).price + product(initial).shipping_fee;
const fee = Math.floor((product(initial).price * product(initial).commission_rate) / 100);
const payload = (method, more = {}) => ({
  broadcastId: ids[0],
  productId: product(initial).id,
  quantity: 1,
  total,
  requestId: "test-live-request-" + method,
  name: "가상 구매자",
  phone: "010-0000-0000",
  zipcode: "00000",
  address: "가상 주문 테스트",
  memo: "",
  method,
  ...(method === "pin" || method === "buy" ? { brand } : {}),
  ...more,
});
const call = (data) => purchase({ ok: false, message: "" }, fd(data));
const submit = (method, more) => call(payload(method, more));
const bankStep = (paymentId, method = "confirm") => call({ paymentId, method });
const paid = (r) => assert.ok(r.ok && !r.pending && !r.cancelled, "Order expected: " + r.message);
const denied = (r) => assert.ok(!r.ok, "Expected rejection: " + r.message);
const pending = async () => {
  const r = await submit("bank");
  assert.ok(r.ok && r.pending, r.message);
  const { id, amount, bank, account, holder, dueDate } = r.pending;
  assert.ok(id && bank && account && holder && Date.parse(dueDate) > Date.now());
  assert.equal(amount, total);
  assert.equal(getDb().payments.find((p) => p.id === id)?.status, "pending");
  unchanged();
  return id;
};
const pinFor = async (amount = 50000) => {
  current = admin;
  const result = await issue({ brand, amount, count: 1 });
  current = buyer;
  assert.ok(result.ok, result.message);
  return result.data[0].pin;
};
function unchanged() {
  assert.equal(orders().length, 0);
  assert.equal(commissions().length, 0);
  assert.equal(creator().pending_balance, creator(initial).pending_balance);
  assert.equal(buyerBalance(), initialBalance);
  assert.deepEqual(funds(), funds(initial));
}
function paidOnce(expectedBalance = initialBalance, qty = 1) {
  assert.equal(orders().length, 1);
  const order = orders()[0];
  assert.equal(order.status, "paid");
  assert.equal(order.quantity, qty);
  assert.equal(order.amount, product(initial).price * qty);
  assert.equal(order.shipping_fee, qty === 1 ? product(initial).shipping_fee : 0);
  assert.equal(product().stock, initialStock - qty);
  assert.equal(commissions().length, 1);
  assert.equal(commissions()[0].status, "pending");
  assert.equal(commissions()[0].amount, fee * qty);
  assert.equal(creator().pending_balance, creator(initial).pending_balance + fee * qty);
  assert.equal(buyerBalance(), expectedBalance);
  if (expectedBalance === initialBalance) assert.deepEqual(funds(), funds(initial));
  return order;
}
async function cancelPaid(expectedBalance = initialBalance) {
  const args = fd({ order_id: orders()[0].id, status: "cancelled" });
  await update(args);
  await update(args);
  assert.equal(orders().length, 1);
  assert.equal(orders()[0].status, "cancelled");
  assert.equal(product().stock, initialStock);
  assert.equal(buyerBalance(), expectedBalance);
  if (expectedBalance === initialBalance) assert.deepEqual(funds(), funds(initial));
  assert.equal(commissions().length, 1);
  assert.equal(commissions()[0].status, "cancelled");
  assert.equal(creator().pending_balance, creator(initial).pending_balance);
}
const checks = [];
const test = (title, fn) => checks.push([title, fn]);
test("seed has three linked live streams", () => {
  for (const id of ids) {
    const live = getDb().live_broadcasts.find((b) => b.id === id);
    assert.equal(live.status, "live");
    assert.ok(
      live.products.length && live.products.every((id) => getDb().products.find((p) => p.id === id && p.stock > 0)),
    );
  }
});
test("buyer point debit, duplicate and cancellation only once", async () => {
  denied(await submit("points"));
  unchanged();
  const c = await charge({ method: "buy", brand, amount: 50000, requestId: "qa-live-test-charge" });
  assert.equal(c.credited, 50000);
  paid(await submit("points"));
  await submit("points");
  paidOnce(initialBalance + 50000 - total);
  await cancelPaid(initialBalance + 50000);
  assert.deepEqual(
    funds()
      .slice(-3)
      .map((f) => f.amount),
    [50000, -total, total],
  );
});
test("bank pending, repeated request, owner confirmation, duplicate, order cancellation", async () => {
  const id = await pending();
  const replay = await submit("bank");
  assert.equal(replay.pending?.id, id, replay.message);
  assert.equal(getDb().payments.length, 1);
  current = alt;
  denied(await bankStep(id));
  denied(await bankStep(id, "cancel"));
  current = buyer;
  paid(await bankStep(id));
  await bankStep(id);
  await submit("bank");
  paidOnce();
  assert.equal(getDb().payments.length, 1);
  assert.equal(getDb().payments[0].status, "paid");
  await cancelPaid();
  assert.ok(["cancelled", "refunded"].includes(getDb().payments[0].status));
});
test("bank pending cancellation blocks later confirmation", async () => {
  const id = await pending();
  const r = await bankStep(id, "cancel");
  assert.ok(r.ok && r.cancelled, r.message);
  denied(await bankStep(id));
  assert.equal(getDb().payments[0].status, "cancelled");
  unchanged();
  assert.equal(product().stock, initialStock);
});
for (const [key, mutate] of Object.entries({
  ended: (d) => {
    source(d).status = "ended";
  },
  price: (d) => {
    product(d).price += 1000;
  },
  "sold out": (d) => {
    product(d).stock = 0;
  },
  disconnected: (d) => {
    source(d).products = [];
  },
  expiry: (d) => {
    d.payments[0].metadata_json.due_date = "2000-01-01T00:00:00.000Z";
  },
})) {
  test("bank confirmation rechecks " + key, async () => {
    const id = await pending();
    tx(mutate);
    const previous = product().stock;
    denied(await bankStep(id));
    assert.notEqual(getDb().payments[0].status, "paid");
    unchanged();
    assert.equal(product().stock, previous);
  });
}
test("new gift card checkout debit, duplicate and refund without points", async () => {
  paid(await submit("buy"));
  await submit("buy");
  paidOnce();
  assert.equal(getDb().payments.filter((p) => p.status === "paid" && p.amount === total).length, 1);
  assert.equal(
    getDb().gift_cards.reduce((sum, c) => sum + c.balance, 0),
    0,
  );
  await cancelPaid();
  assert.ok(getDb().payments.every((p) => ["cancelled", "refunded"].includes(p.status)));
  assert.equal(
    getDb().gift_cards.reduce((sum, c) => sum + c.balance, 0),
    0,
  );
});
test("PIN partial redemption, original card refund and duplicate cancellation", async () => {
  const pin = await pinFor();
  const id = getDb().gift_cards[0].id;
  paid(await submit("pin", { pin }));
  await submit("pin", { pin });
  paidOnce();
  assert.equal(getDb().gift_cards[0].id, id);
  assert.equal(getDb().gift_cards[0].balance, 50000 - total);
  assert.equal(getDb().gift_cards[0].owner_id, buyer.id);
  assert.equal(JSON.stringify(getDb()).includes(pin.replaceAll("-", "")), false);
  await cancelPaid();
  assert.equal(getDb().gift_cards.length, 1);
  assert.equal(getDb().gift_cards[0].id, id);
  assert.equal(getDb().gift_cards[0].balance, 50000);
  assert.equal(getDb().gift_cards[0].owner_id, buyer.id);
});
test("PIN exact face value, spent PIN cannot be reused, cancellation restores usable card", async () => {
  const pin = await pinFor(total);
  paid(await submit("pin", { pin }));
  paidOnce();
  assert.equal(getDb().gift_cards[0].balance, 0);
  denied(await submit("pin", { pin, requestId: "test-live-request-pin-two" }));
  await cancelPaid();
  assert.equal(getDb().gift_cards[0].balance, total);
  paid(await submit("pin", { pin, requestId: "test-live-request-pin-three" }));
  assert.equal(getDb().gift_cards[0].balance, 0);
});
test("PIN invalid, underfunded, wrong brand, expired or different holder", async () => {
  denied(await submit("pin", { pin: "INVALID" }));
  denied(await submit("pin", { pin: "TEST-TEST-TEST-TEST" }));
  const pin = await pinFor(10000);
  denied(await submit("pin", { pin }));
  assert.equal(getDb().gift_cards[0].balance, 10000);
  const enough = await pinFor();
  denied(await submit("pin", { pin: enough, brand: settings(initial).gift_card_brands[1] }));
  tx((d) => {
    d.gift_cards[1].owner_id = alt.id;
  });
  denied(await submit("pin", { pin: enough }));
  tx((d) => {
    d.gift_cards[1].owner_id = null;
    d.gift_cards[1].expires_at = "2000-01-01T00:00:00.000Z";
  });
  denied(await submit("pin", { pin: enough }));
  unchanged();
  assert.equal(getDb().gift_cards[1].balance, 50000);
  assert.equal(getDb().payments.filter((p) => p.status === "paid").length, 0);
});
test("concurrent resend gift checkout only once", async () => {
  const results = await Promise.all([submit("buy"), submit("buy")]);
  assert.ok(results.some((r) => r.ok));
  paidOnce();
  assert.equal(getDb().payments.filter((p) => p.status === "paid").length, 1);
});
test("concurrent PIN checks have one debit and one commission", async () => {
  const pin = await pinFor();
  const results = await Promise.all([submit("pin", { pin }), submit("pin", { pin })]);
  assert.ok(results.some((r) => r.ok));
  paidOnce();
  assert.equal(getDb().gift_cards[0].balance, 50000 - total);
});
test("delivery releases commission only once, no refund after completion", async () => {
  paid(await submit("buy", { quantity: 2, total: product(initial).price * 2 }));
  const order = paidOnce(initialBalance, 2);
  tx((d) => {
    const o = orders(d)[0];
    changeOrderStatus(d, o, "shipped", admin.id);
    changeOrderStatus(d, o, "delivered", admin.id);
    changeOrderStatus(d, o, "delivered", admin.id);
  });
  await update(fd({ order_id: order.id, status: "cancelled" }));
  assert.equal(orders()[0].status, "delivered");
  assert.equal(commissions()[0].status, "available");
  assert.equal(creator().available_balance, creator(initial).available_balance + 2 * fee);
  assert.equal(creator().pending_balance, creator(initial).pending_balance);
  assert.equal(product().stock, initialStock - 2);
});
test("changed price, quantity, ended broadcast blocked before issuing or redeeming", async () => {
  const pin = await pinFor();
  for (const method of ["bank", "buy", "pin"]) {
    denied(await submit(method, { pin, total: 1 }));
    denied(await submit(method, { pin, quantity: 0 }));
    denied(await submit(method, { pin, broadcastId: "sample-live-drip" }));
  }
  assert.equal(getDb().payments.length, 0);
  assert.equal(getDb().gift_cards[0].balance, 50000);
  unchanged();
});
test("direct purchases require active buyer", async () => {
  const pin = await pinFor();
  for (current of [null, admin, { ...buyer, status: "pending" }, initial.profiles.find((p) => p.role === "creator")]) {
    for (const method of ["bank", "buy", "pin"]) denied(await submit(method, { pin }));
  }
  assert.equal(getDb().payments.length, 0);
  assert.equal(getDb().gift_cards[0].balance, 50000);
  unchanged();
});
test("pending live deposits cannot be treated as point topups or generic manual payments", async () => {
  const { approveDepositAction: approve } = load("./actions/payment-actions");
  const { hasCheckout } = load("./payment/provider");
  const id = await pending();
  assert.equal(hasCheckout(getDb().payments.find((p) => p.id === id)), false);
  denied(await charge({ method: "confirm", id }));
  current = admin;
  await approve(fd({ payment_id: id }));
  current = buyer;
  assert.equal(getDb().payments.find((p) => p.id === id).status, "pending");
  unchanged();
  paid(await bankStep(id));
  paidOnce();
});
test("point topup cannot be used as a live payment", async () => {
  const r = await charge({ method: "bank", amount: total, requestId: "qa-bank-topup-only" });
  assert.ok(r.pending);
  denied(await bankStep(r.pending.id));
  assert.equal(getDb().payments[0].status, "pending");
  unchanged();
});
test("concurrent bank issue and concurrent confirmation", async () => {
  const results = await Promise.all([submit("bank"), submit("bank")]);
  const id = results.find((r) => r.pending)?.pending?.id;
  assert.ok(id);
  assert.equal(getDb().payments.length, 1);
  const confirmations = await Promise.all([bankStep(id), bankStep(id)]);
  assert.ok(confirmations.some((r) => r.ok));
  paidOnce();
  assert.equal(getDb().payments.length, 1);
});
test("a single request cannot spend through bank and gift card at the same time", async () => {
  const id = await pending();
  await submit("buy", { requestId: "test-live-request-bank" });
  await bankStep(id);
  paidOnce();
  assert.equal(getDb().payments.filter((p) => p.status === "paid").length, 1);
  assert.equal(getDb().payments.filter((p) => p.status === "pending").length, 0);
});
test("disabled payment options reject valid test requests", async () => {
  const pin = await pinFor();
  tx((d) => {
    d.settings.service_payment = { ...settings(d), bank_transfer_enabled: false, gift_card_enabled: false };
  });
  for (const method of ["bank", "buy", "pin"]) denied(await submit(method, { pin }));
  assert.equal(getDb().payments.length, 0);
  assert.equal(getDb().gift_cards[0].balance, 50000);
  unchanged();
});
test("production blocks direct mock methods even with mock checkout enabled", async () => {
  const pin = await pinFor();
  runtime.env.NODE_ENV = "production";
  for (const allow of ["0", "1"]) {
    runtime.env.CELEBRITY_ALLOW_MOCK_PAYMENT = allow;
    for (const method of ["bank", "buy", "pin"]) denied(await submit(method, { pin }));
  }
  assert.equal(getDb().payments.length, 0);
  assert.equal(getDb().gift_cards[0].balance, 50000);
  unchanged();
});
test("production blocks confirmation of a test deposit", async () => {
  const id = await pending();
  runtime.env.NODE_ENV = "production";
  denied(await bankStep(id));
  unchanged();
});
test("bank and PIN topups still credit once and respect the remaining PIN balance", async () => {
  const r = await charge({ method: "bank", amount: 4000, requestId: "bank-topup" });
  assert.ok(r.pending);
  const finish = () => charge({ method: "confirm", id: r.pending.id });
  assert.equal((await finish()).credited, 4000);
  denied(await finish());
  const pin = await pinFor();
  paid(await submit("pin", { pin }));
  const fromPin = () => charge({ method: "pin", brand, pin });
  assert.equal((await fromPin()).credited, 50000 - total);
  denied(await fromPin());
  assert.equal(buyerBalance(), initialBalance + 4000 + 50000 - total);
  await cancelPaid(initialBalance + 4000 + 50000 - total);
  assert.equal(getDb().gift_cards[0].balance, total);
});
test("five failed PINs block both payment and topup attempts", async () => {
  const pin = await pinFor();
  for (let i = 0; i < 5; i++) denied(await submit("pin", { pin: "TEST-TEST-TEST-TEST" }));
  denied(await submit("pin", { pin }));
  denied(await charge({ method: "pin", brand, pin }));
  assert.equal(getDb().gift_cards[0].balance, 50000);
  unchanged();
});
test("only the server snapshot determines shipping and its copy is removed after payment", async () => {
  const paymentId = await pending();
  paid(await call({ method: "confirm", paymentId, address: "주소 변경 시도", total: 1 }));
  const order = paidOnce();
  assert.equal(order.address, payload("bank").address);
  assert.equal(getDb().payments[0].metadata_json.order_input, undefined);
});
test("an invalid option or a disabled virtual account cannot make an order", async () => {
  for (const method of ["points", "bank", "buy"]) denied(await submit(method, { option: "invalid" }));
  assert.equal(getDb().payments.length, 0);
  const id = await pending();
  tx((d) => {
    d.settings.service_payment = { ...settings(d), bank_transfer_enabled: false };
  });
  denied(await bankStep(id));
  assert.ok((await bankStep(id, "cancel")).cancelled);
  assert.equal(getDb().payments[0].metadata_json.order_input, undefined);
  unchanged();
});
test("an undelivered order's commission cannot be released by hand", async () => {
  paid(await bankStep(await pending()));
  const commission = getDb().wallet_transactions.find((t) => t.type === "product_commission" && t.status === "pending");
  assert.ok(commission);
  current = getDb().profiles.find((p) => p.role === "admin");
  const form = new FormData();
  form.set("id", commission.id);
  await load("lib/actions/admin-actions").releaseWalletTxAction(form);
  assert.equal(getDb().wallet_transactions.find((t) => t.id === commission.id).status, "pending");
});
test("paused items, taken down items and suspended sellers cannot sell", async () => {
  const { buyShorts, shortsOnSale } = load("lib/market-purchase");
  const { marketBalance, marketQuote } = load("lib/market-checkout");
  const id = getDb().shorts_market_items.find((i) => i.status === "approved" && i.original_file).id;
  const item = (d) => d.shorts_market_items.find((i) => i.id === id);
  const seller = (d) => d.profiles.find((p) => p.id === item(d).creator_id);
  const blocked = () => {
    assert.equal(shortsOnSale(getDb(), item(getDb())), false);
    const quote = marketQuote(item(getDb()).price, marketBalance(getDb(), buyer), true);
    assert.equal(tx((d) => buyShorts(d, buyer, id, quote)).ok, false);
  };
  assert.ok(shortsOnSale(getDb(), item(getDb())));
  tx((d) => void (item(d).paused = true));
  blocked();
  tx((d) => void Object.assign(item(d), { paused: false, status: "rejected" }));
  blocked();
  tx((d) => { item(d).status = "approved"; seller(d).status = "suspended"; });
  blocked();
  assert.equal(getDb().shorts_market_purchases.length, 0);
});
test("the menu counts and notices follow the work of the other account", async () => {
  const { alertsFor } = load("lib/alerts");
  const admin = getDb().profiles.find((p) => p.role === "admin");
  const orders = () => alertsFor(getDb(), admin).counts["/admin/products/orders"] ?? 0;
  const before = orders();
  paid(await bankStep(await pending()));
  assert.equal(orders(), before + 1);
  const order = getDb().product_orders.at(-1);
  assert.ok(alertsFor(getDb(), getDb().profiles.find((p) => p.id === order.creator_id)).unread > 0);
  assert.equal(alertsFor(getDb(), buyer).items.some((n) => n.href.startsWith("/admin")), false);
});
const person = (d, role, skip) => d.profiles.find((p) => p.role === role && p.status === "active" && p.id !== skip);
test("sample balances equal their transaction history", () => {
  assert.deepEqual(ledgerIssues(initial), []);
});
test("a price policy change does not alter the reward or the budget of an open campaign", () => {
  const { reviewParticipation } = load("lib/review-participation");
  const { campaignPayouts, computeCampaignCost, keepCampaignPrices } = load("lib/queries");
  const { completeCampaign, unspentBudget } = load("lib/participation");
  const { addPointTx } = load("lib/services");
  const worker = person(getDb(), "creator");
  const budget = () => getDb().point_wallets.find((w) => w.advertiser_id === admin.id).point_balance;
  const start = budget();
  const input = { campaign_type: "distribute_existing_video", platforms: ["youtube"], distribution_count: 3, video_production_count: 0, video_duration_tier: null };
  let promised, cost;
  tx((d) => {
    promised = campaignPayouts(d, input).deploy;
    cost = computeCampaignCost(d, input);
    // 단가를 저장하지 않던 예전 캠페인
    d.ad_campaigns.push({ ...input, id: "qa-campaign", advertiser_id: admin.id, title: "단가 확인", status: "recruiting", point_spent: cost.total, total_cost: cost.total });
    addPointTx(d, { advertiserId: admin.id, type: "spend", amount: -cost.total, campaignId: "qa-campaign" });
    d.campaign_participations.push({ id: "qa-part", campaign_id: "qa-campaign", creator_id: worker.id, participation_type: "deploy", status: "deploy_submitted" });
    keepCampaignPrices(d);
    for (const rate of d.settings.distribution_rates) Object.assign(rate, { creator_payout: rate.creator_payout * 10, advertiser_charge: rate.advertiser_charge * 10 });
  });
  assert.ok(promised > 0);
  const review = () => reviewParticipation(admin, "qa-part", "deploy_submitted", "approve", "");
  assert.ok(review().ok);
  assert.equal(review().ok, false);
  const rewards = getDb().wallet_transactions.filter((t) => t.related_id === "qa-part");
  assert.deepEqual(rewards.map((t) => t.amount), [promised]);
  assert.equal(unspentBudget(getDb(), getDb().ad_campaigns.at(-1)), cost.perDist * 2);
  assert.equal(tx((d) => completeCampaign(d, admin, "qa-campaign")), null);
  assert.ok(tx((d) => completeCampaign(d, admin, "qa-campaign")));
  assert.equal(budget(), start - cost.perDist);
});
test("market points match the quote, with no automatic discount, for shorts and exclusive videos", async () => {
  const { marketBalance, marketQuote } = load("lib/market-checkout");
  const { purchaseMarketAction } = load("lib/actions/shorts-market-actions");
  const { refundMarketPurchase } = load("lib/market-purchase");
  const { addBuyerPointTx } = load("lib/services");
  const item = getDb().shorts_market_items.find((i) => i.status === "approved" && i.original_file);
  const videoId = "qa-point-checkout";
  const balance = () => marketBalance(getDb(), buyer);
  const discount = balance().discount_balance;
  assert.ok(discount >= 3000);
  tx((d) => {
    d.shorts_market_items.find((i) => i.id === item.id).price = 3000;
    const video = d.videos.find((v) => v.status === "available" && !v.paused);
    d.videos.push({ ...video, id: videoId, price: 3000, original_video_url: "/uploads/qa-clip.mp4" });
    addBuyerPointTx(d, { buyerId: buyer.id, type: "charge", amount: 32000 - initialBalance });
  });
  for (const [kind, id] of [["shorts", item.id], ["video", videoId]]) {
    const quote = marketQuote(3000, balance(), false);
    assert.deepEqual(quote, { price: 3000, discount: 0, points: 3000, remaining: 29000 });
    const result = await purchaseMarketAction(kind, id, quote);
    assert.ok(result.ok, result.message);
    assert.equal((await purchaseMarketAction(kind, id, quote)).ok, true);
    assert.deepEqual(balance(), { point_balance: 29000, discount_balance: discount });
    const order = (kind === "shorts" ? getDb().shorts_market_purchases : getDb().video_purchases).at(-1);
    assert.equal(order.discount_used, 0);
    assert.equal(tx((d) => refundMarketPurchase(d, admin.id, order.id, "확인")), null);
    assert.equal(buyerBalance(), 32000);
  }
});
test("a short with insufficient points requires a top-up or explicit discount and rejects changed totals", async () => {
  const { marketBalance, marketQuote } = load("lib/market-checkout");
  const { purchaseMarketAction } = load("lib/actions/shorts-market-actions");
  const { refundMarketPurchase } = load("lib/market-purchase");
  const id = getDb().shorts_market_items.find((i) => i.status === "approved" && i.original_file).id;
  const buy = (quote) => purchaseMarketAction("shorts", id, quote);
  const balance = () => marketBalance(getDb(), buyer);
  tx((d) => { d.shorts_market_items.find((i) => i.id === id).price = 3000; });
  const before = balance();
  const short = marketQuote(3000, before, false);
  assert.equal(short.remaining, -2100);
  assert.equal((await buy(short)).ok, false);
  const free = marketQuote(3000, before, true);
  assert.equal(free.points, 0);
  for (const stale of [null, { ...free, price: 1 }, { ...free, remaining: 0 }, { ...free, discount: 3100 }]) {
    assert.equal((await buy(stale)).ok, false);
  }
  assert.deepEqual(balance(), before);
  assert.equal((await buy(free)).ok, true);
  assert.deepEqual(balance(), { ...before, discount_balance: before.discount_balance - 3000 });
  const purchaseId = getDb().shorts_market_purchases.at(-1).id;
  assert.equal(tx((d) => refundMarketPurchase(d, admin.id, purchaseId, "확인")), null);
  assert.deepEqual(balance(), before);
});
test("an optional partial discount is charged once and a refund restores both sides once", () => {
  const { buyShorts, refundMarketPurchase } = load("lib/market-purchase");
  const { marketQuote } = load("lib/market-checkout");
  const { addBuyerPointTx } = load("lib/services");
  const id = getDb().shorts_market_items.find((i) => i.status === "approved" && i.original_file).id;
  const item = (d = getDb()) => d.shorts_market_items.find((i) => i.id === id);
  const seller = () => getDb().wallets.find((w) => w.user_id === item().creator_id)?.available_balance ?? 0;
  const purse = () => getDb().buyer_wallets.find((w) => w.buyer_id === buyer.id);
  const buy = () => tx((d) => buyShorts(d, buyer, id, marketQuote(item(d).price, purse(), true)));
  tx((d) => { item(d).price = 50000; });
  const before = [purse().point_balance, purse().discount_balance, seller()];
  assert.equal(buy().ok, false);
  assert.deepEqual([purse().point_balance, purse().discount_balance, seller()], before);
  tx((d) => void addBuyerPointTx(d, { buyerId: buyer.id, type: "charge", amount: 50000 }));
  const first = buy();
  assert.ok(first.ok);
  assert.equal(buy().id, first.id);
  assert.equal(purse().discount_balance, 0);
  assert.equal(purse().point_balance, before[0] + before[1]);
  const bought = getDb().shorts_market_purchases.at(-1);
  assert.equal(bought.creator_payout + bought.platform_fee, 50000);
  assert.equal(seller(), before[2] + bought.creator_payout);
  assert.equal(tx((d) => refundMarketPurchase(d, admin.id, first.id, "확인")), null);
  assert.ok(tx((d) => refundMarketPurchase(d, admin.id, first.id, "확인")));
  assert.deepEqual([purse().point_balance, purse().discount_balance, seller()], [before[0] + 50000, before[1], before[2]]);
});
test("a creator purchase is not counted as income", () => {
  const { buyShorts, refundMarketPurchase } = load("lib/market-purchase");
  const { adminStats, walletTxLabel } = load("lib/queries");
  const item = getDb().shorts_market_items.find((i) => i.status === "approved" && i.original_file);
  const maker = getDb().wallets.map((w) => getDb().profiles.find((p) => p.id === w.user_id)).find((p) => p.role === "creator" && p.id !== item.creator_id);
  tx((d) => { d.shorts_market_items.find((i) => i.id === item.id).price = 1000; });
  const before = adminStats().creatorEarnings;
  const result = tx((d) => buyShorts(d, maker, item.id));
  assert.ok(result.ok, result.message);
  assert.equal(walletTxLabel(getDb().wallet_transactions.find((t) => t.user_id === maker.id && t.amount === -1000)), "영상 구매");
  assert.equal(adminStats().creatorEarnings, before + getDb().shorts_market_purchases.at(-1).creator_payout);
  tx((d) => refundMarketPurchase(d, admin.id, result.id, "확인"));
  assert.equal(adminStats().creatorEarnings, before);
});
test("a custom request holds the price, pays once, and a cancellation returns it", () => {
  const { selectCreator, deliverRequest, reviewDelivery, cancelCustomRequest } = load("lib/custom-requests");
  const { addBuyerPointTx } = load("lib/services");
  const worker = person(getDb(), "creator");
  const purse = () => getDb().buyer_wallets.find((w) => w.buyer_id === buyer.id).point_balance;
  const income = () => getDb().wallets.find((w) => w.user_id === worker.id)?.available_balance ?? 0;
  const make = (n) => tx((d) => {
    d.custom_requests.push({ ...d.custom_requests[0], id: "qa-origin" + n, buyerId: buyer.id, status: "approved" });
    d.custom_video_requests.push({ id: "qa-req" + n, custom_request_id: "qa-origin" + n, buyer_id: buyer.id, title: "의뢰", budget: 0, status: "open", assigned_creator_id: null });
    d.custom_video_applications.push({ id: "qa-app" + n, request_id: "qa-req" + n, creator_id: worker.id, proposed_price: 30000, status: "applied" });
  });
  make(1);
  assert.equal(tx((d) => selectCreator(d, buyer, "qa-app1")), "points");
  tx((d) => { addBuyerPointTx(d, { buyerId: buyer.id, type: "charge", amount: 60000 }); d.settings.custom_request_fee_rate = 10; });
  const [points, earned] = [purse(), income()];
  assert.equal(tx((d) => selectCreator(d, buyer, "qa-app1")), "ok");
  assert.equal(tx((d) => selectCreator(d, buyer, "qa-app1")), "invalid");
  assert.equal(purse(), points - 30000);
  tx((d) => { d.settings.custom_request_fee_rate = 50; });
  assert.equal(tx((d) => deliverRequest(d, worker, "qa-req1", "https://example.com/v")), "ok");
  const delivery = getDb().custom_video_deliveries.at(-1).id;
  assert.equal(tx((d) => reviewDelivery(d, buyer, delivery, "approve")), true);
  assert.equal(tx((d) => reviewDelivery(d, buyer, delivery, "approve")), false);
  assert.equal(income(), earned + 27000);
  make(2);
  assert.equal(tx((d) => selectCreator(d, buyer, "qa-app2")), "ok");
  assert.equal(tx((d) => cancelCustomRequest(d, admin, "qa-origin2")), true);
  assert.equal(tx((d) => cancelCustomRequest(d, admin, "qa-origin2")), false);
  assert.equal(purse(), points - 30000);
  // 신청한 뒤 정지된 크리에이터는 고를 수 없고 포인트도 빠지지 않는다.
  make(3);
  tx((d) => { d.profiles.find((p) => p.id === worker.id).status = "suspended"; });
  assert.equal(tx((d) => selectCreator(d, buyer, "qa-app3")), "inactive");
  assert.equal(purse(), points - 30000);
});
test("a payout is held once, returned when rejected and closed when paid", async () => {
  const { requestPayoutAction } = load("lib/actions/payout-actions");
  const { processPayoutAction } = load("lib/actions/admin-actions");
  const { adminStats } = load("lib/queries");
  const maker = getDb().profiles.find((p) => p.id === getDb().wallets[0].user_id);
  const purse = () => getDb().wallets.find((w) => w.user_id === maker.id);
  const start = { ...purse() };
  const owed = adminStats().pendingPayout;
  const ask = async (amount) => {
    current = maker;
    return requestPayoutAction({ ok: false }, fd({ amount, bank_name: "시험은행", bank_account_number: "000-000-000000", account_holder: "시험", resident_id_number: "" }));
  };
  const decide = async (decision) => {
    current = admin;
    await processPayoutAction(fd({ id: getDb().payout_requests.at(-1).id, decision, reason: "확인" }));
  };
  assert.equal((await ask(start.available_balance + 1)).ok, false);
  assert.equal((await ask(1)).ok, false);
  const result = await ask(100000);
  assert.ok(result.ok, JSON.stringify(result));
  assert.equal(purse().available_balance, start.available_balance - 100000);
  assert.equal(adminStats().pendingPayout, owed);
  await decide("paid");
  assert.equal(purse().paid_balance, start.paid_balance);
  await decide("reject");
  await decide("reject");
  assert.equal(purse().available_balance, start.available_balance);
  assert.ok((await ask(100000)).ok);
  await decide("approve");
  await decide("paid");
  await decide("paid");
  await decide("reject");
  assert.equal(purse().available_balance, start.available_balance - 100000);
  assert.equal(purse().paid_balance, start.paid_balance + 100000);
});
const { membershipPaymentAction: member } = load("./actions/membership-actions");
const { applyRefund } = load("./payment/refund");
async function joining(run) {
  const creatorId = source(initial).creator_id;
  const id = tx((d) => {
    d.profiles.find((p) => p.id === creatorId).is_partner = false;
    d.payments.push({ id: "qa-partner", user_id: creatorId, payment_type: "partner_fee", amount: 1500000, status: "pending",
      provider: "mock", provider_payment_id: null, metadata_json: {}, created_at: new Date().toISOString(), paid_at: null });
    return "qa-partner";
  });
  const me = () => getDb().profiles.find((p) => p.id === creatorId);
  const bill = () => getDb().payments.find((p) => p.id === id);
  current = me();
  await run({ id, me, bill, creatorId });
}
test("a membership is paid once by a test deposit", () => joining(async ({ id, me, bill }) => {
  denied(await member({ method: "confirm", paymentId: id }));
  assert.ok((await member({ method: "bank", paymentId: id })).ok);
  assert.ok((await member({ method: "cancel", paymentId: id })).ok);
  denied(await member({ method: "confirm", paymentId: id }));
  assert.equal(me().is_partner, false);
  assert.ok((await member({ method: "bank", paymentId: id })).ok);
  current = buyer;
  denied(await member({ method: "confirm", paymentId: id }));
  current = me();
  assert.ok((await member({ method: "confirm", paymentId: id })).ok);
  denied(await member({ method: "confirm", paymentId: id }));
  assert.equal(bill().status, "paid");
  assert.equal(me().is_partner, true);
}));
test("a membership takes several PINs, keeps the change and gives it back on refund", () => joining(async ({ id, me, bill, creatorId }) => {
  const pins = [await pinFor(1000000), await pinFor(1000000)];
  current = me();
  const balances = () => getDb().gift_cards.filter((c) => c.owner_id === creatorId).map((c) => c.balance);
  denied(await member({ method: "pins", paymentId: id, pins: [pins[0], pins[0]] }));
  assert.deepEqual(balances(), []);
  assert.equal((await member({ method: "check", paymentId: id, pin: pins[0].toLowerCase() })).gift.balance, 1000000);
  assert.ok((await member({ method: "pins", paymentId: id, pins })).ok);
  denied(await member({ method: "pins", paymentId: id, pins }));
  assert.deepEqual(balances(), [0, 500000]);
  assert.equal(me().is_partner, true);
  tx((d) => applyRefund(d, d.payments.find((p) => p.id === id), admin.id, "qa"));
  assert.deepEqual(balances(), [1000000, 1000000]);
  assert.equal(bill().status, "refunded");
  assert.equal(me().is_partner, false);
}));
test("a membership can buy a gift card, and production or bad PINs cannot pay", () => joining(async ({ id, me, bill }) => {
  runtime.env.NODE_ENV = "production";
  denied(await member({ method: "buy", paymentId: id, brand }));
  runtime.env.NODE_ENV = "development";
  for (let i = 0; i < 6; i++) denied(await member({ method: "check", paymentId: id, pin: "AAAABBBBCCCCDDD" + i }));
  assert.equal(getDb().audit_logs.filter((l) => l.action === "gift_card_pin_failed").length, 5);
  assert.ok((await member({ method: "buy", paymentId: id, brand })).ok);
  assert.equal(bill().provider, "mock_gift_card");
  assert.equal(me().is_partner, true);
  tx((d) => applyRefund(d, d.payments.find((p) => p.id === id), admin.id, "qa"));
  assert.equal(getDb().gift_cards.at(-1).status, "void");
}));
test("a buyer can charge with only a PIN", async () => {
  const pin = await pinFor(30000);
  assert.equal((await charge({ method: "pin", pin })).credited, 30000);
  denied(await charge({ method: "pin", pin }));
  denied(await charge({ method: "pin", pin: "AAAABBBBCCCCDDDD" }));
  assert.equal(buyerBalance(), initialBalance + 30000);
});
const { createProductAction: addProduct, updateProductAction: editProduct, updateOrderShippingAction: ship, deleteProductAction: removeProduct } = load("./actions/commerce-actions");
const redirected = async (run, url) => assert.equal((await run.then((r) => assert.fail(JSON.stringify(r)), (e) => e)).url, url);
test("a product can be edited and restocked without losing a sale made meanwhile", async () => {
  current = admin;
  const form = (more) => fd({ name: "수정 테스트", price: 5000, stock: 3, commission_rate: 20, option_name: "색상", option_values: "검정,흰색", ...more });
  denied(await addProduct({ ok: false }, form({ price: 0 })));
  await redirected(addProduct({ ok: false }, form({ product_code: "QA-1" })), "/admin/products");
  const saved = () => getDb().products.find((p) => p.product_code === "QA-1");
  const { id, created_at } = saved();
  tx((d) => { d.products.find((p) => p.id === id).stock = 1; }); // 수정 화면을 연 뒤 2개가 팔렸다.
  await redirected(editProduct({ ok: false }, form({ product_id: id, stock_before: 3, stock: 13, price: 7000, commission_rate: 0, option_values: "검정" })), "/admin/products");
  const p = saved();
  assert.deepEqual([p.id, p.created_at, p.stock, p.price, p.commission_rate, p.options[0].values], [id, created_at, 11, 7000, 0, ["검정"]]);
  denied(await editProduct({ ok: false }, form({ product_id: "없음", stock_before: 0 })));
  tx((d) => { source(d).products.push(id); });
  await removeProduct(fd({ product_id: id }));
  assert.ok(!saved() && !source().products.includes(id));
});
test("the buyer is told the courier and tracking number once", async () => {
  tx((d) => load("lib/services").addBuyerPointTx(d, { buyerId: buyer.id, type: "charge", amount: total }));
  paid(await submit("points"));
  current = admin;
  const order = orders()[0];
  const mine = () => getDb().notifications.filter((n) => n.user_id === buyer.id && n.text.includes("1234567890"));
  for (let i = 0; i < 2; i++) await ship(fd({ order_id: order.id, courier: "CJ대한통운", tracking_no: "1234567890" }));
  assert.equal(orders()[0].status, "shipped");
  assert.equal(mine().length, 1);
});
test("a refunded signup fee can be paid again and rewards the referrer again", () => {
  const { applyPaymentEffects, paymentBlocked } = load("lib/payment/effects");
  const [friend, host] = getDb().profiles.filter((p) => p.role === "creator");
  tx((d) => {
    const me = d.profiles.find((p) => p.id === friend.id);
    Object.assign(me, { status: "pending", referred_by_user_id: host.id });
    d.referral_rewards = d.referral_rewards.filter((r) => r.referee_id !== friend.id);
    d.wallet_transactions = d.wallet_transactions.filter((t) => !(t.type === "signup_referral" && t.related_id === friend.id && t.status === "cancelled"));
    d.payments.push({ id: "qa-signup", user_id: friend.id, payment_type: "signup_fee", amount: 10000, status: "pending", provider: "mock", provider_payment_id: null, metadata_json: {}, created_at: new Date().toISOString(), paid_at: null });
  });
  const pay = (id) => tx((d) => {
    const p = d.payments.find((x) => x.id === id);
    assert.equal(paymentBlocked(d, p), null);
    Object.assign(p, { status: "paid", paid_at: p.created_at });
    applyPaymentEffects(d, p);
  });
  const rewards = () => getDb().referral_rewards.filter((r) => r.referee_id === friend.id).map((r) => r.status);
  pay("qa-signup");
  assert.deepEqual(rewards(), ["PENDING"]);
  tx((d) => applyRefund(d, d.payments.find((p) => p.id === "qa-signup"), admin.id, "qa"));
  assert.deepEqual(rewards(), ["CANCELLED"]);
  const again = getDb().payments.filter((p) => p.user_id === friend.id && p.payment_type === "signup_fee" && p.status === "pending");
  assert.deepEqual(again.map((p) => p.amount), [10000]);
  pay(again[0].id);
  assert.deepEqual(rewards(), ["CANCELLED", "PENDING"]);
});
test("only an unused purchased gift card is refunded, once", async () => {
  const { purchaseGiftCardAction: buyCard, adminRefundGiftCardAction: refundCard } = load("./actions/service-payment-actions");
  current = getDb().profiles.find((p) => p.id === source(initial).creator_id);
  const cards = [];
  for (let i = 0; i < 2; i++) cards.push((await buyCard({ brand, amount: settings(getDb()).gift_card_purchase_amounts[0] })).data);
  denied(await refundCard(cards[0].id));
  current = admin;
  const card = (id) => getDb().gift_cards.find((c) => c.id === id);
  assert.ok((await refundCard(cards[0].id)).ok);
  denied(await refundCard(cards[0].id));
  assert.deepEqual([card(cards[0].id).status, card(cards[0].id).balance], ["void", 0]);
  assert.equal(getDb().payments.find((p) => p.id === card(cards[0].id).purchase_payment_id).status, "refunded");
  tx((d) => {
    const c = d.gift_cards.find((x) => x.id === cards[1].id);
    c.balance -= 1000;
    load("./service-payment/core").addGiftCardTx(d, { gift_card_id: c.id, user_id: c.owner_id, type: "use", amount: -1000, balance_after: c.balance, order_id: null, provider_tx_id: null });
  });
  denied(await refundCard(cards[1].id));
  // 발행사 상품권은 구매 결제가 없어 환불 대상이 아니다.
  await pinFor(10000);
  current = admin;
  denied(await refundCard(getDb().gift_cards.at(-1).id));
});
test("an own-video campaign needs a video, and rejected applicants do not fill it", async () => {
  const { createCampaignAction: create } = load("./actions/campaign-actions");
  const { joinCampaign } = load("lib/participation");
  current = admin;
  tx((d) => load("lib/services").addPointTx(d, { advertiserId: admin.id, type: "charge", amount: 10000000 }));
  const form = (more) => fd({ title: "보유 영상 배포", campaign_type: "distribute_own_video", distribution_count: 2, video_production_count: 0, platforms: "youtube", ...more });
  const count = getDb().ad_campaigns.length;
  denied(await create({ ok: false }, form({ pool_video_count: 0 })));
  denied(await create({ ok: false }, form({ pool_video_count: 1, pool_video_0_url: "javascript:alert(1)" })));
  assert.equal(getDb().ad_campaigns.length, count);
  await redirected(create({ ok: false }, form({ pool_video_count: 1, pool_video_0_url: "https://example.com/v.mp4" })), "/admin/campaigns");
  const { id } = getDb().ad_campaigns.at(-1);
  const [one, two, three] = getDb().profiles.filter((p) => p.role === "creator");
  tx((d) => {
    Object.assign(d.ad_campaigns.at(-1), { status: "recruiting", participation_limit: 1 });
    d.campaign_participations.push({ id: "qa-out", campaign_id: id, creator_id: one.id, status: "deploy_rejected", participation_type: "deploy", applied_at: "", updated_at: "" });
  });
  const joined = tx((d) => joinCampaign(d, two, id, "deploy"));
  assert.equal(joined.video?.video_url, "https://example.com/v.mp4");
  assert.equal(tx((d) => joinCampaign(d, three, id, "deploy")).ok, false);
});
test("work can be submitted after a cancelled entry is applied for again", async () => {
  const { joinCampaign, cancelParticipation, submitWork } = load("lib/participation");
  const creator = getDb().profiles.find((p) => p.role === "creator");
  const campaign = structuredClone(getDb().ad_campaigns[0]);
  Object.assign(campaign, { id: "qa-rejoin", campaign_type: "distribute_only", status: "recruiting", distribution_count: 3, video_production_count: 0, participation_limit: null });
  tx((d) => {
    d.ad_campaigns.push(campaign);
    (d.campaign_videos ??= []).push(...[1, 2].map((n) => ({ id: "qa-v" + n, campaign_id: campaign.id, video_url: "https://example.com/" + n + ".mp4", title: "v" + n, order_index: n, allocation_status: "available", created_at: "", updated_at: "" })));
  });
  const first = tx((d) => joinCampaign(d, creator, campaign.id, "deploy"));
  assert.ok(first.ok, first.message);
  assert.ok(tx((d) => cancelParticipation(d, creator, first.participation.id)));
  const again = tx((d) => joinCampaign(d, creator, campaign.id, "deploy"));
  assert.ok(again.ok, again.message);
  tx((d) => void (d.campaign_participations.find((p) => p.id === again.participation.id).status = "accepted"));
  const sent = tx((d) => submitWork(d, creator, (p) => p.campaign_id === campaign.id, { link: "https://youtu.be/abcdefghijk" }));
  assert.ok(sent.ok, sent.message);
  assert.equal(sent.participation.id, again.participation.id);
});
test("verifying a creator channel tells the creator once", async () => {
  const { verifyChannelAction: verify } = load("./actions/admin-actions");
  const account = getDb().social_accounts[0];
  tx((d) => void (d.social_accounts[0].verified_status = "unverified"));
  const told = () => getDb().notifications.filter((n) => n.user_id === account.creator_id && n.text.includes("채널이 인증되었습니다")).length;
  const before = told();
  await assert.rejects(verify(fd({ channel_id: account.id, verified: "1" })));
  current = admin;
  for (let i = 0; i < 2; i++) await verify(fd({ channel_id: account.id, verified: "1" }));
  assert.equal(getDb().social_accounts[0].verified_status, "verified");
  assert.equal(told(), before + 1);
});
test("overdue deposits leave the menu counts", () => {
  const { adminTasks } = load("lib/alerts");
  const waiting = () => adminTasks(getDb()).find((t) => t.label === "이용대금 입금 확인").count;
  const before = waiting();
  const add = (id, deadline) => tx((d) => {
    (d.service_orders ??= []).push({ id, order_no: id, user_id: buyer.id, method: "bank_transfer", items: [], total_amount: 1000, status: "awaiting_deposit", deposit_deadline: deadline, gift_card_usages: [] });
  });
  add("qa-late", "2020-01-01T00:00:00.000Z");
  assert.equal(waiting(), before);
  add("qa-open", new Date(Date.now() + 3600_000).toISOString());
  assert.equal(waiting(), before + 1);
});
test("signing up needs consent, and an account closes only when nothing is owed", async () => {
  const { signupAction } = load("./actions/auth-actions");
  const { withdrawAccount, withdrawalBlocks } = load("./withdrawal");
  const join = { email: "qa-close@example.com", password: "password12", name: "탈퇴 확인", role: "buyer" };
  const refused = await signupAction({ ok: false }, fd(join));
  assert.equal(refused.ok, false);
  assert.ok(refused.fieldErrors.agree);
  assert.ok(!getDb().profiles.some((p) => p.email === join.email));
  const user = { ...structuredClone(buyer), id: "qa-close", email: join.email, status: "active" };
  tx((d) => {
    d.profiles.push(user);
    d.buyer_wallets.push({ id: "qa-close-w", buyer_id: user.id, point_balance: 0, discount_balance: 500 });
    d.payments.push({ id: "qa-close-p", user_id: user.id, payment_type: "point_charge", amount: 1000, status: "pending", provider: "mock", metadata_json: {} });
  });
  const { addBuyerPointTx } = load("./services");
  tx((d) => void addBuyerPointTx(d, { buyerId: user.id, type: "charge", amount: 1000 }));
  assert.match(tx((d) => withdrawAccount(d, user.id)), /1,000P/);
  tx((d) => void addBuyerPointTx(d, { buyerId: user.id, type: "spend", amount: -1000 }));
  assert.equal(tx((d) => withdrawAccount(d, user.id)), null);
  assert.equal(getDb().profiles.find((p) => p.id === user.id).status, "withdrawn");
  assert.equal(getDb().payments.find((p) => p.id === "qa-close-p").status, "cancelled");
  // 출금할 수익이 남은 크리에이터와 최고관리자는 바로 탈퇴할 수 없다.
  const creator = getDb().profiles.find((p) => p.email === "creator@celebrity.test");
  assert.ok(withdrawalBlocks(getDb(), creator).some((text) => text.includes("출금")));
  assert.ok(tx((d) => withdrawAccount(d, admin.id)));
});
test("a broadcast only moves forward, and one with orders or on air cannot be deleted", async () => {
  const { updateLiveBroadcastStatusAction: move, deleteLiveBroadcastAction: remove } = load("./actions/live-actions");
  const host = getDb().profiles.find((p) => p.email === "creator@celebrity.test");
  const base = { creator_id: host.id, creator_name: host.name, description: "", youtube_url: "", embed_url: "", products: [], broadcast_url: "", created_at: "", updated_at: "" };
  tx((d) => void d.live_broadcasts.push({ ...base, id: "qa-a", title: "가", status: "scheduled" }, { ...base, id: "qa-b", title: "나", status: "ended" }));
  tx((d) => void d.product_orders.push({ ...d.product_orders[0], id: "qa-order", broadcast_id: "qa-b" }));
  const find = (id) => getDb().live_broadcasts.find((b) => b.id === id);
  current = host;
  await move(fd({ id: "qa-a", status: "ended" }));
  assert.equal(find("qa-a").status, "scheduled");
  await move(fd({ id: "qa-a", status: "live" }));
  await remove(fd({ id: "qa-a" }));
  assert.equal(find("qa-a").status, "live");
  await move(fd({ id: "qa-a", status: "ended" }));
  await move(fd({ id: "qa-a", status: "live" }));
  assert.equal(find("qa-a").status, "ended");
  await remove(fd({ id: "qa-a" }));
  assert.equal(find("qa-a"), undefined);
  await remove(fd({ id: "qa-b" }));
  assert.ok(find("qa-b"));
});
const reviewMode = () => {
  runtime.env = { NODE_ENV: "production", CELEBRITY_PAYMENT_PROVIDER: "review", CELEBRITY_REVIEW_CHECKOUT: "full", CELEBRITY_ALLOW_MOCK_PAYMENT: "0" };
};
test("PG 심사는 별도 DB에서 두 결제 수단만 허용한다", async () => {
  const { databaseName, pointChargePreview, fullReview } = load("./payment/provider");
  runtime.env = { NODE_ENV: "production", CELEBRITY_PAYMENT_PROVIDER: "manual", CELEBRITY_REVIEW_CHECKOUT: "full" };
  assert.equal(databaseName(), "app.sqlite");
  assert.equal(pointChargePreview(), false);
  assert.equal(fullReview(), false);
  runtime.env.CELEBRITY_PAYMENT_PROVIDER = "sandbox";
  assert.equal(databaseName(), "sandbox.sqlite");
  reviewMode();
  assert.equal(databaseName(), "pg-review.sqlite");
  assert.equal(fullReview(), true);
  assert.equal(pointChargePreview(), true);
  denied(await submit("points"));
  const id = await pending();
  paid(await bankStep(id));
  paid(await bankStep(id));
  paidOnce();
});
test("PG 심사 포인트 입금과 상품권 구매는 중복 적립되지 않는다", async () => {
  reviewMode();
  const issue = await charge({ method: "bank", amount: 10000, requestId: "review-bank" });
  assert.ok(issue.pending);
  assert.match(issue.pending.account, /^\d{3}-\*{6}-\d{5}$/);
  const finish = () => charge({ method: "confirm", id: issue.pending.id });
  assert.ok((await finish()).ok);
  denied(await finish());
  const buy = () => charge({ method: "buy", brand, amount: 50000, requestId: "review-gift" });
  assert.ok((await buy()).ok);
  await buy();
  assert.equal(buyerBalance(), initialBalance + 60000);
});
test("공개 심사에서 구매자는 PIN으로 충전하고 중복 사용을 막는다", async () => {
  reviewMode();
  const pin = await pinFor(30000);
  assert.equal((await charge({ method: "pin", pin })).credited, 30000);
  denied(await charge({ method: "pin", pin }));
  assert.equal(buyerBalance(), initialBalance + 30000);
});
test("파트너 가입비 300만원에 상품권 여러 장을 쓴 뒤 서비스 입금과 상품권 구매·등록·사용까지 진행한다", () => joining(async ({ id, me, bill }) => {
  reviewMode();
  tx(d => { d.payments.find(p => p.id === id).amount = 3000000; });
  const pins = [await pinFor(1000000), await pinFor(1000000), await pinFor(1000000)];
  current = me();
  for (const pin of pins) assert.equal((await member({ method: "check", paymentId: id, pin })).gift.balance, 1000000);
  denied(await member({ method: "pins", paymentId: id, pins: [pins[0], pins[1], pins[0]] }));
  assert.ok((await member({ method: "pins", paymentId: id, pins })).ok);
  assert.equal(bill().status, "paid");
  current = me();
  assert.ok(current.is_partner);
  const { createBankTransferOrderAction, confirmReviewDepositAction, purchaseGiftCardAction, verifyGiftCardPinAction, payWithGiftCardsAction } = load("./actions/service-payment-actions");
  const selections = [{ service_key: "ai_video", option_key: "15s", quantity: 1 }];
  const bank = await createBankTransferOrderAction({ selections, depositor_name: "검증", cash_receipt_type: "none" });
  assert.ok(bank.ok, bank.message);
  const finish = () => confirmReviewDepositAction(bank.data.order_no);
  current = { ...me(), id: "other" };
  denied(await finish());
  current = me();
  delete runtime.env.CELEBRITY_REVIEW_CHECKOUT;
  denied(await finish());
  reviewMode();
  const result = await finish();
  assert.ok(result.ok, result.message);
  denied(await finish());
  const card = await purchaseGiftCardAction({ brand, amount: 50000 });
  assert.ok(card.ok, card.message);
  const verified = await verifyGiftCardPinAction(card.data.pin);
  assert.equal(verified.data.balance, 50000);
  const used = await payWithGiftCardsAction({ selections, gift_card_ids: [verified.data.id] });
  assert.ok(used.ok, used.message);
  assert.equal(getDb().gift_cards.find(c => c.id === verified.data.id).balance, 47000);
  assert.equal(getDb().service_orders.filter(o => o.status === "paid").length, 2);
}));
test("PG 심사 영상 구매는 승인 후에만 지급하고 가격 변경과 중복 승인을 차단한다", async () => {
  reviewMode();
  const { purchaseMarketAction } = load("lib/actions/shorts-market-actions");
  const { refundMarketPurchase } = load("lib/market-purchase");
  const { confirmPaymentAction } = load("lib/actions/payment-actions");
  const item = getDb().shorts_market_items.find(i => i.status === "approved" && !i.paused && i.original_file);
  tx(d => { d.shorts_market_items.find(i => i.id === item.id).price = 3000; });
  const start = () => purchaseMarketAction("shorts", item.id, null, 3000);
  await assert.rejects(start, e => e.url.startsWith("/payment/"));
  const paymentId = getDb().payments.at(-1).id;
  await assert.rejects(start, e => e.url.includes(paymentId));
  await confirmPaymentAction(fd({ payment_id: paymentId }));
  assert.equal(getDb().payments.at(-1).status, "pending");
  const pay = () => member({ paymentId, method: "buy", brand });
  tx(d => { d.shorts_market_items.find(i => i.id === item.id).price = 5000; });
  denied(await pay());
  assert.equal(getDb().gift_cards.length, 0);
  tx(d => { d.shorts_market_items.find(i => i.id === item.id).price = 3000; });
  assert.ok((await pay()).ok);
  denied(await pay());
  const purchase = getDb().shorts_market_purchases.at(-1);
  assert.equal(purchase.paid_from, "checkout");
  assert.equal(tx(d => refundMarketPurchase(d, admin.id, purchase.id, "검증")), null);
  assert.equal(getDb().payments.at(-1).status, "refunded");
  assert.equal(getDb().gift_cards.at(-1).status, "void");
  assert.equal(buyerBalance(), initialBalance);
});
test("PG 심사 의뢰 작업비는 입금 때 예치하고 취소하면 해당 결제로 환불한다", async () => {
  reviewMode();
  const { acceptApplicationAction } = load("./actions/request-actions");
  const { cancelCustomRequest } = load("./custom-requests");
  const creator = person(getDb(), "creator");
  tx(d => {
    d.custom_requests.push({ id: "review-origin", buyerId: buyer.id, status: "approved" });
    d.custom_video_requests.push({ id: "review-job", custom_request_id: "review-origin", buyer_id: buyer.id, title: "의뢰", status: "open" });
    d.custom_video_applications.push({ id: "review-app", request_id: "review-job", creator_id: creator.id, proposed_price: 30000, status: "applied" });
  });
  await assert.rejects(() => acceptApplicationAction(fd({ application_id: "review-app" })), e => e.url.startsWith("/payment/"));
  const paymentId = getDb().payments.at(-1).id;
  assert.ok((await member({ method: "bank", paymentId })).ok);
  assert.equal(getDb().custom_video_requests.at(-1).status, "open");
  assert.ok((await member({ method: "confirm", paymentId })).ok);
  assert.equal(getDb().custom_video_requests.at(-1).escrow_amount, 30000);
  assert.ok(tx(d => cancelCustomRequest(d, admin, "review-origin")));
  assert.equal(getDb().payments.at(-1).status, "refunded");
  assert.equal(buyerBalance(), initialBalance);
});
test("PG 심사 기존 수동 충전과 광고 예산은 가상계좌 또는 상품권으로 한 번만 충전한다", async () => {
  reviewMode();
  const { createPayment } = load("lib/services");
  for (const owner of [buyer, admin]) {
    current = owner;
    const paymentId = tx(d => {
      const p = createPayment(d, { userId: owner.id, paymentType: "point_charge", amount: 10000 });
      p.provider = "manual";
      return p.id;
    });
    assert.ok((await member({ method: "bank", paymentId })).ok);
    assert.ok((await member({ method: "confirm", paymentId })).ok);
    denied(await member({ method: "buy", paymentId, brand }));
  }
  assert.equal(buyerBalance(), initialBalance + 10000);
});
test("PG 심사 가입비와 구독료는 회원 상태에 맞춰 결제한다", async () => {
  reviewMode();
  const { createPayment } = load("lib/services");
  const creator = person(getDb(), "creator");
  for (const [owner, paymentType] of [[buyer, "signup_fee"], [creator, "subscription"]]) {
    current = owner;
    const paymentId = tx(d => {
      if (paymentType === "signup_fee") d.profiles.find(p => p.id === owner.id).status = "pending";
      return createPayment(d, { userId: owner.id, paymentType, amount: 30000 }).id;
    });
    assert.ok((await member({ method: "buy", paymentId, brand })).ok);
    const updated = getDb().profiles.find(p => p.id === owner.id);
    assert.equal(updated.status, "active");
    if (paymentType === "subscription") assert.ok(updated.subscription_active_until);
  }
});
test("결제사 연결 전에는 충전, 주문, 가입비 모두 주문서까지만 생성한다", async () => {
  runtime.env = { NODE_ENV: "production", CELEBRITY_PAYMENT_PROVIDER: "review" };
  assert.equal(load("./payment/provider").databaseName(), "pg-review.sqlite");
  tx(d => {d.checkout_drafts = [];});
  const first = await charge({method:"bank",amount:50000,requestId:"one"});
  assert.equal(first.gateway.method,"가상계좌");
  const gift = await charge({method:"buy",brand,amount:50000,requestId:"two"});
  assert.equal(gift.gateway.method,"상품권");
  assert.equal(first.gateway.id, gift.gateway.id);
  const order = await submit("bank");
  assert.equal(order.gateway.amount,total);
  assert.equal((await submit("buy")).gateway.method,"상품권");
  denied(await submit("points"));
  unchanged();
  assert.equal(getDb().payments.length,0);
  await joining(async ({id,me,bill}) => {
    const account=await member({method:"bank",paymentId:id});
    assert.equal(account.gateway.amount,bill().amount);
    assert.equal((await member({method:"buy",paymentId:id,brand})).gateway.method,"상품권");
    denied(await member({method:"confirm",paymentId:id}));
    assert.equal(bill().status,"pending");
    assert.equal(me().is_partner,false);
    assert.equal(getDb().gift_cards.length,0);
    const {createBankTransferOrderAction,purchaseGiftCardAction}=load("./actions/service-payment-actions");
    tx(d=>{d.profiles.find(p=>p.id===current.id).is_partner=true});
    current=me();
    const service=await createBankTransferOrderAction({selections:[{service_key:"ai_video",option_key:"15s",quantity:1}],depositor_name:"검증",cash_receipt_type:"none"});
    assert.equal(service.gateway?.amount,3000,service.message);
    const purchase=await purchaseGiftCardAction({brand,amount:50000});
    assert.equal(purchase.gateway?.amount,50000,purchase.message);
    assert.equal(getDb().gift_cards.length,0);
    assert.equal(getDb().service_orders.length,0);
    assert.equal(getDb().user_virtual_accounts.length,0);
  });
});
let failed = 0;
for (const [title, run] of checks) {
  runtime.env = { NODE_ENV: "development" };
  tx((d) => void Object.assign(d, JSON.parse(baseline)));
  current = buyer;
  try {
    await run();
    // 무엇을 하든 잔액은 거래 내역의 합과 같아야 한다.
    assert.deepEqual(ledgerIssues(getDb()), []);
    console.log("PASS", title);
  } catch (e) {
    failed++;
    console.log("FAIL", title, (e.stack ?? e.message).split("\n").slice(0, 8).join("\n"));
  }
}
console.log({ database: "memory", passed: checks.length - failed, failed, total, fee });
db.close();
if (failed) process.exitCode = 1;
