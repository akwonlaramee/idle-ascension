// TEST-MODE ONLY. Never put Stripe secrets in browser code.
const express = require('express');
const Stripe = require('stripe');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({path:path.join(__dirname,'.env')});

const app = express();
const PORT = Number(process.env.PORT || 3000);
const APP_URL = process.env.APP_URL || 'http://localhost:3000';
const secret = process.env.STRIPE_SECRET_KEY || '';
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
if (!secret.startsWith('sk_test_') || secret.includes('replace_me')) {
  console.error('Payments disabled: set STRIPE_SECRET_KEY to a Stripe TEST secret (sk_test_...).');
}
const stripe = secret.startsWith('sk_test_') && !secret.includes('replace_me') ? new Stripe(secret) : null;
const catalog = Object.freeze({
  founder_aura: { name: 'Founder Aura', description: 'A cosmetic golden aura effect. No combat advantage.', amount: 499, currency: 'cad' },
  celestial_outfit: { name: 'Celestial Outfit', description: 'A cosmetic outfit entitlement. No combat advantage.', amount: 799, currency: 'cad' }
});
const ledgerPath = path.join(__dirname, 'test-purchase-ledger.jsonl');
const processedEventIds = new Set();\ntry { for (const line of fs.readFileSync(ledgerPath,'utf8').split('\\n')) { if (!line.trim()) continue; const row=JSON.parse(line); if(row.eventId) processedEventIds.add(row.eventId); } } catch {}
const rate = new Map();
function limited(req,res,next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now(), old = rate.get(ip) || [];
  const recent = old.filter(t => now-t < 60_000);
  if (recent.length >= 12) return res.status(429).json({error:'Too many requests. Try again shortly.'});
  recent.push(now); rate.set(ip,recent); next();
}
app.get('/api/health',(_req,res)=>res.json({ok:true,paymentsEnabled:!!stripe,mode:stripe?'test':'disabled'}));
app.get('/api/store',(_req,res)=>res.json({mode:'test',items:Object.entries(catalog).map(([id,p])=>({id,name:p.name,description:p.description,priceCents:p.amount,currency:p.currency}))}));

// Stripe needs the unmodified raw body to verify the webhook signature.
app.post('/api/stripe-webhook', express.raw({type:'application/json'}), (req,res)=>{
  if (!stripe || !webhookSecret.startsWith('whsec_') || webhookSecret.includes('replace_me')) return res.status(503).send('Test payments are not configured.');
  const signature=req.headers['stripe-signature'];
  let event;
  try { event=stripe.webhooks.constructEvent(req.body,signature,webhookSecret); }
  catch(err) { return res.status(400).send('Invalid webhook signature.'); }
  if (event.type==='checkout.session.completed' || event.type==='checkout.session.async_payment_succeeded') {
    const session=event.data.object;
    if (session.payment_status==='paid') {
      const record={eventId:event.id,sessionId:session.id,productId:session.metadata?.product_id||null,amountTotal:session.amount_total,currency:session.currency,paidAt:new Date().toISOString(),mode:'test'};
      // Local development audit only; replace with a durable DB + idempotent entitlement service before launch.
      fs.appendFile(ledgerPath,JSON.stringify(record)+'\n',err=>{if(err)console.error('Could not write test ledger:',err.message);});
    }
  }
  if (event.type==='checkout.session.async_payment_failed') console.warn('Test checkout payment failed:',event.id);
  res.json({received:true});
});
app.use(express.json({limit:'8kb'}));
app.post('/api/create-checkout-session',limited,async(req,res)=>{
  if (!stripe) return res.status(503).json({error:'Test checkout is not configured yet. A guardian/account owner must configure Stripe test credentials on the server.'});
  const product=catalog[req.body?.productId];
  if (!product) return res.status(400).json({error:'Unknown store item.'});
  try {
    const session=await stripe.checkout.sessions.create({
      mode:'payment',
      line_items:[{price_data:{currency:product.currency,unit_amount:product.amount,product_data:{name:product.name,description:product.description}},quantity:1}],
      success_url:APP_URL+'/?payment=success&session_id={CHECKOUT_SESSION_ID}',
      cancel_url:APP_URL+'/?payment=cancelled',
      metadata:{product_id:req.body.productId},
      billing_address_collection:'auto'
    });
    res.json({url:session.url});
  } catch(err) {
    console.error('Checkout creation failed:',err.message);
    res.status(502).json({error:'Could not start checkout.'});
  }
});
app.use(express.static(path.join(__dirname,'..')));
app.listen(PORT,()=>console.log('Dark Realms test/payment server on port '+PORT+'; Stripe '+(stripe?'TEST MODE':'DISABLED')));
