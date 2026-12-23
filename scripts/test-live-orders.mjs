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
  const id = getDb().shorts_market_items.find((i) => i.status === "approved" && i.original_file).id;
  const item = (d) => d.shorts_market_items.find((i) => i.id === id);
  const seller = (d) => d.profiles.find((p) => p.id === item(d).creator_id);
  const blocked = () => {
    assert.equal(shortsOnSale(getDb(), item(getDb())), false);
    assert.equal(tx((d) => buyShorts(d, d.profiles.find((p) => p.id === buyer.id), id)).ok, false);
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
let failed = 0;
for (const [title, run] of checks) {
  runtime.env = { NODE_ENV: "development" };
  tx((d) => void Object.assign(d, JSON.parse(baseline)));
  current = buyer;
  try {
    await run();
    console.log("PASS", title);
  } catch (e) {
    failed++;
    console.log("FAIL", title, (e.stack ?? e.message).split("\n").slice(0, 8).join("\n"));
  }
}
console.log({ database: "memory", passed: checks.length - failed, failed, total, fee });
db.close();
if (failed) process.exitCode = 1;
