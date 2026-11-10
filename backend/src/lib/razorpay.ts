import Razorpay from "razorpay";

export type ProviderOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt?: string | null;
  status?: string;
  notes?: Record<string, unknown> | null;
};

export type ProviderPayment = {
  id: string;
  order_id?: string | null;
  amount: number;
  currency: string;
  status: string;
  captured?: boolean;
  method?: string;
  error_code?: string | null;
  error_description?: string | null;
  created_at?: number;
  amount_refunded?: number;
  refund_status?: string | null;
  notes?: Record<string, unknown> | null;
};

export type ProviderRefund = {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status?: string;
  receipt?: string | null;
  notes?: Record<string, unknown> | null;
  created_at?: number;
};

export interface RazorpayGateway {
  createOrder(input: { amount: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<ProviderOrder>;
  findOrdersByReceipt(receipt: string): Promise<ProviderOrder[]>;
  fetchPayment(paymentId: string): Promise<ProviderPayment>;
  createFullRefund(paymentId: string, input: { amount: number; receipt: string; notes: Record<string, string> }): Promise<ProviderRefund>;
  findRefunds(paymentId: string): Promise<ProviderRefund[]>;
}

let testGateway: RazorpayGateway | null = null;
let cachedGateway: RazorpayGateway | null = null;

function required(name: "RAZORPAY_KEY_ID" | "RAZORPAY_KEY_SECRET"): string {
  const value = process.env[name]?.trim();
  if (!value) throw Object.assign(new Error("Payment processing is not configured"), { statusCode: 503, code: "PAYMENT_CONFIGURATION_MISSING" });
  return value;
}

export function assertRazorpayConfiguration(): void {
  required("RAZORPAY_KEY_ID");
  required("RAZORPAY_KEY_SECRET");
  if (!process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
    throw new Error("RAZORPAY_WEBHOOK_SECRET is required in production");
  }
}

export function getRazorpayKeyId(): string {
  return required("RAZORPAY_KEY_ID");
}

/** Reject live provider credentials outside production before any gateway call. */
export function assertRazorpayKeyMode(keyId: string, nodeEnv = process.env.NODE_ENV): void {
  if (nodeEnv !== "production" && !keyId.startsWith("rzp_test_")) {
    throw Object.assign(new Error("Development payment flows require a Razorpay test key"), { statusCode: 503, code: "PAYMENT_TEST_MODE_REQUIRED" });
  }
}

export function getRazorpayKeySecret(): string {
  return required("RAZORPAY_KEY_SECRET");
}

export function getRazorpayWebhookSecret(): string {
  const value = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!value) throw Object.assign(new Error("Payment webhooks are not configured"), { statusCode: 503, code: "PAYMENT_CONFIGURATION_MISSING" });
  return value;
}

export function setRazorpayGatewayForTests(gateway: RazorpayGateway | null): void {
  if (process.env.NODE_ENV !== "test") throw new Error("Razorpay test gateway injection is available only in NODE_ENV=test");
  testGateway = gateway;
}

export function getRazorpayGateway(): RazorpayGateway {
  if (testGateway) return testGateway;
  const keyId = required("RAZORPAY_KEY_ID");
  assertRazorpayKeyMode(keyId);
  if (cachedGateway) return cachedGateway;

  const client = new Razorpay({ key_id: keyId, key_secret: required("RAZORPAY_KEY_SECRET") });
  cachedGateway = {
    async createOrder(input) {
      return await client.orders.create({ ...input, partial_payment: false }) as unknown as ProviderOrder;
    },
    async findOrdersByReceipt(receipt) {
      const result = await client.orders.all({ receipt });
      return result.items as unknown as ProviderOrder[];
    },
    async fetchPayment(paymentId) {
      return await client.payments.fetch(paymentId) as unknown as ProviderPayment;
    },
    async createFullRefund(paymentId, input) {
      return await client.payments.refund(paymentId, input) as unknown as ProviderRefund;
    },
    async findRefunds(paymentId) {
      const result = await client.payments.fetchMultipleRefund(paymentId);
      return result.items as unknown as ProviderRefund[];
    },
  };
  return cachedGateway;
}
