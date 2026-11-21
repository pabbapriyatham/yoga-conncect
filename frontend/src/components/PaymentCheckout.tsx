import React,{useEffect,useState} from "react";
import {api} from "../api";
import {X} from "lucide-react";
type CheckoutInstance={open:()=>void;on:(event:string,callback:(response:any)=>void)=>void};
type CheckoutOptions=Record<string,any>;
function allowedKey(){const key=String(import.meta.env.VITE_RAZORPAY_KEY_ID||"");const mode=String(import.meta.env.VITE_RAZORPAY_MODE||"");if(import.meta.env.MODE==="production")return mode==="live"&&key.startsWith("rzp_live_")?key:"";return mode!=="live"&&key.startsWith("rzp_test_")?key:""}
let checkoutScript: Promise<void> | undefined;

function loadCheckout(): Promise<void> {
  const checkoutWindow = window as Window & { Razorpay?: unknown };
  if (typeof checkoutWindow.Razorpay === "function") return Promise.resolve();
  if (checkoutScript) return checkoutScript;

  checkoutScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.yogasphereRazorpay = "true";

    const fail = () => {
      script.remove();
      reject(new Error("Unable to load Razorpay Checkout"));
    };
    script.onerror = fail;
    script.onload = () => {
      if (typeof checkoutWindow.Razorpay === "function") resolve();
      else fail();
    };
    document.body.appendChild(script);
  }).finally(() => {
    checkoutScript = undefined;
  });

  return checkoutScript;
}
export function PaymentCheckout({bookingId,onClose,onVerified}:{bookingId:string;onClose:()=>void;onVerified:()=>void}){const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");useEffect(()=>{const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")onClose()};window.addEventListener("keydown",closeOnEscape);return()=>window.removeEventListener("keydown",closeOnEscape)},[onClose]);async function start(){setBusy(true);setError("");setMessage("");const expectedKey=allowedKey();if(!expectedKey){setError("Razorpay checkout is disabled: configure a Razorpay test key and test mode for development. No order was created.");setBusy(false);return}try{const order=await api<{success:boolean;data:{key_id:string;payment_id:string;order_id:string;amount:number;currency:string}}>(`/api/payments/bookings/${bookingId}/order`,{method:"POST",body:JSON.stringify({})});if(order.data.key_id!==expectedKey||!order.data.key_id.startsWith("rzp_test_")&&import.meta.env.MODE!=="production")throw new Error("The backend payment key does not match the configured safe checkout mode. No checkout was opened.");await loadCheckout();const options:CheckoutOptions={key:order.data.key_id,amount:order.data.amount,currency:order.data.currency,name:"Yogasphere",description:"Yoga session",order_id:order.data.order_id,handler:async(response:any)=>{try{const verified=await api<{success:boolean;message:string;data:{transaction_status:string}}>("/api/payments/verify",{method:"POST",body:JSON.stringify({internal_payment_id:order.data.payment_id,razorpay_order_id:response.razorpay_order_id,razorpay_payment_id:response.razorpay_payment_id,razorpay_signature:response.razorpay_signature})});setMessage(`${verified.message} · ${verified.data?.transaction_status||"status pending"}`);onVerified()}catch(e){setError(e instanceof Error?e.message:"Server verification failed. Check payment history before retrying.")}},modal:{ondismiss:()=>setMessage("Checkout closed. Payment status will update only after server verification or a signed webhook.")}};const Checkout=(window as any).Razorpay as new(options:CheckoutOptions)=>CheckoutInstance;const checkout=new Checkout(options);checkout.on("payment.failed",(response:any)=>setError(response?.error?.description||"Razorpay reports the payment failed. Check payment history before retrying."));checkout.open()}catch(e){setError(e instanceof Error?e.message:"Unable to start test checkout")}finally{setBusy(false)}}return <div className="modal-wrap" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title"><button className="close" aria-label="Close checkout" onClick={onClose}><X/></button><span className="eyebrow">Razorpay checkout</span><h2 id="payment-title">Complete your session payment</h2><p>Yogasphere confirms payment only after the backend verifies the Razorpay signature and provider status.</p>{error&&<p className="error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}<button className="dark-btn full" onClick={()=>void start()} disabled={busy}>{busy?"Preparing secure checkout…":"Continue to secure checkout"}</button><button className="outline-btn full" onClick={onClose}>Close</button></section></div>}
